const mongoose = require('mongoose');
const foodModel = require('../models/food.model');
const storageService = require('../services/storage.service');
const likeModel = require('../models/likes.model');
const saveModel = require('../models/save.model');
const reviewModel = require('../models/reviews.model');
const { v4: uuid } = require('uuid');

const normalizeFood = (food, partner) => {
    const plain = typeof food.toObject === 'function' ? food.toObject() : { ...food };
    const resolvedPartner = partner || plain.foodPartner || food.foodPartner;
    return {
        ...plain,
        foodPartner: resolvedPartner,
        foodPartnerName: resolvedPartner?.name || 'Local food maker'
    };
};

async function createFood(req, res) {
    if (!req.file) {
        return res.status(400).json({ message: 'A food video is required' });
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
        return res.status(400).json({ message: 'Food name is required' });
    }

    const fileUploadResult = await storageService.uploadFile(req.file.buffer, uuid());
    const payload = {
        name,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        video: fileUploadResult.url,
        foodPartner: req.foodPartner._id
    };

    if (req.body?.category) payload.category = String(req.body.category).trim();
    if (req.body?.price !== undefined && req.body.price !== '') {
        const parsedPrice = Number(req.body.price);
        if (Number.isFinite(parsedPrice) && parsedPrice >= 0) payload.price = parsedPrice;
    }
    if (req.body?.restaurantSlug) payload.restaurantSlug = String(req.body.restaurantSlug).trim();
    if (req.body?.menuItemId) payload.menuItemId = String(req.body.menuItemId).trim();
    if (req.body?.vegetarian !== undefined) {
        payload.vegetarian = req.body.vegetarian === true || req.body.vegetarian === 'true';
    }
    if (req.body?.spiceLevel !== undefined && req.body.spiceLevel !== '') {
        const parsedSpice = Number(req.body.spiceLevel);
        if (Number.isFinite(parsedSpice) && parsedSpice >= 0 && parsedSpice <= 5) payload.spiceLevel = parsedSpice;
    }
    if (req.body?.sourceType && ['restaurant', 'customer', 'creator', 'editorial'].includes(req.body.sourceType)) {
        payload.sourceType = req.body.sourceType;
    }

    const foodItem = await foodModel.create(payload);

    res.status(201).json({ message: 'food created successfully', food: foodItem });
}

async function getFoodItems(req, res) {
    const { category, q, restaurant, vegOnly, maxPrice } = req.query || {};
    const filter = {};
    if (category && category !== 'For you' && category !== 'All') {
        filter.category = String(category);
    }
    if (restaurant) {
        filter.restaurantSlug = String(restaurant);
    }
    if (vegOnly === 'true') {
        filter.vegetarian = true;
    }
    if (maxPrice && Number.isFinite(Number(maxPrice))) {
        filter.price = { $lte: Number(maxPrice) };
    }
    if (q) {
        const escaped = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (escaped) {
            filter.$or = [
                { name: { $regex: escaped, $options: 'i' } },
                { description: { $regex: escaped, $options: 'i' } },
                { category: { $regex: escaped, $options: 'i' } }
            ];
        }
    }

    const foodItems = await foodModel.find(filter).populate('foodPartner', 'name address').sort({ createdAt: -1 });
    let likedIds = new Set();
    let savedIds = new Set();

    if (req.user?._id) {
        const [likes, saves] = await Promise.all([
            likeModel.find({ user: req.user._id }).select('food'),
            saveModel.find({ user: req.user._id }).select('food')
        ]);
        likedIds = new Set(likes.map((like) => like.food.toString()));
        savedIds = new Set(saves.map((save) => save.food.toString()));
    }

    res.status(200).json({
        message: 'Food items fetched successfully',
        foodItems: foodItems.map((food) => ({
            ...normalizeFood(food),
            isLiked: likedIds.has(food._id.toString()),
            isSaved: savedIds.has(food._id.toString())
        }))
    });
}

async function getFoodById(req, res) {
    if (!mongoose.isValidObjectId(req.params.foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }

    const food = await foodModel.findById(req.params.foodId).populate('foodPartner', 'name address phone');
    if (!food) return res.status(404).json({ message: 'Food bite not found' });

    const [reviews, userReview] = await Promise.all([
        reviewModel.find({ food: food._id }).populate('user', 'fullName').sort({ createdAt: -1 }),
        req.user?._id ? reviewModel.findOne({ food: food._id, user: req.user._id }) : Promise.resolve(null)
    ]);
    const averageRating = reviews.length ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)) : null;

    res.status(200).json({
        food: normalizeFood(food),
        reviews,
        reviewCount: reviews.length,
        averageRating,
        userReview
    });
}

async function getFoodReviews(req, res) {
    if (!mongoose.isValidObjectId(req.params.foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }
    const reviews = await reviewModel.find({ food: req.params.foodId }).populate('user', 'fullName').sort({ createdAt: -1 });
    res.status(200).json({ reviews, reviewCount: reviews.length });
}

async function createReview(req, res) {
    if (!mongoose.isValidObjectId(req.params.foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }
    const { rating, comment } = req.body || {};
    const parsedRating = Number(rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ message: 'Rating must be a whole number from 1 to 5' });
    }
    if (typeof comment !== 'string' || comment.trim().length < 3 || comment.trim().length > 500) {
        return res.status(400).json({ message: 'Review must be between 3 and 500 characters' });
    }
    const food = await foodModel.findById(req.params.foodId);
    if (!food) return res.status(404).json({ message: 'Food bite not found' });

    const review = await reviewModel.findOneAndUpdate(
        { food: food._id, user: req.user._id },
        { rating: parsedRating, comment: comment.trim() },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).populate('user', 'fullName');

    res.status(201).json({ message: 'Review saved successfully', review });
}

async function likeFood(req, res) {
    const { foodId } = req.body || {};
    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }
    const user = req.user;
    const food = await foodModel.findById(foodId);
    if (!food) return res.status(404).json({ message: 'Food bite not found' });

    const isAlreadyLiked = await likeModel.findOne({ user: user._id, food: foodId });
    if (isAlreadyLiked) {
        await likeModel.deleteOne({ user: user._id, food: foodId });
        food.likeCount = Math.max(0, food.likeCount - 1);
        await food.save();
        return res.status(200).json({ message: 'Food unliked successfully', like: false, foodId, likeCount: food.likeCount });
    }

    await likeModel.create({ user: user._id, food: foodId });
    food.likeCount += 1;
    await food.save();
    res.status(201).json({ message: 'Food liked successfully', like: true, foodId, likeCount: food.likeCount });
}

async function saveFood(req, res) {
    const { foodId } = req.body || {};
    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }
    const user = req.user;
    const food = await foodModel.findById(foodId);
    if (!food) return res.status(404).json({ message: 'Food bite not found' });

    const isAlreadySaved = await saveModel.findOne({ user: user._id, food: foodId });
    if (isAlreadySaved) {
        await saveModel.deleteOne({ user: user._id, food: foodId });
        food.savesCount = Math.max(0, food.savesCount - 1);
        await food.save();
        return res.status(200).json({ message: 'Food unsaved successfully', save: false, foodId, savesCount: food.savesCount });
    }

    await saveModel.create({ user: user._id, food: foodId });
    food.savesCount += 1;
    await food.save();
    res.status(201).json({ message: 'Food saved successfully', save: true, foodId, savesCount: food.savesCount });
}

async function getSaveFood(req, res) {
    const savedFoods = await saveModel
        .find({ user: req.user._id })
        .populate({ path: 'food', populate: { path: 'foodPartner', select: 'name address' } });

    const validSaved = savedFoods.filter((saved) => saved.food);

    res.status(200).json({
        message: 'Saved foods retrieved successfully',
        savedFoods: validSaved.map((saved) => ({ ...saved.toObject(), food: normalizeFood(saved.food) }))
    });
}

async function getMyFoodItems(req, res) {
    const foodItems = await foodModel
        .find({ foodPartner: req.foodPartner._id })
        .sort({ createdAt: -1 })
        .lean();
    res.status(200).json({ foodItems });
}

async function deleteFood(req, res) {
    if (!mongoose.isValidObjectId(req.params.foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }
    const food = await foodModel.findById(req.params.foodId);
    if (!food) return res.status(404).json({ message: 'Food bite not found' });
    if (!food.foodPartner || food.foodPartner.toString() !== req.foodPartner._id.toString()) {
        return res.status(403).json({ message: 'You can only delete your own food bites' });
    }

    await Promise.all([
        foodModel.deleteOne({ _id: food._id }),
        likeModel.deleteMany({ food: food._id }),
        saveModel.deleteMany({ food: food._id }),
        reviewModel.deleteMany({ food: food._id })
    ]);

    res.status(200).json({ message: 'Food bite deleted successfully', foodId: food._id });
}

module.exports = {
    createFood,
    getFoodItems,
    getMyFoodItems,
    getFoodById,
    getFoodReviews,
    createReview,
    likeFood,
    saveFood,
    getSaveFood,
    deleteFood
};
