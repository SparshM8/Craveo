const mongoose = require('mongoose');
const foodModel = require('../models/food.model');
const storageService = require('../services/storage.service');
const likeModel = require('../models/likes.model');
const saveModel = require('../models/save.model');
const reviewModel = require('../models/reviews.model');
const { v4: uuid } = require('uuid');

const ALLOWED_CATEGORIES = new Set(['For you', 'Spicy', 'Must try', 'Late night', 'Sweet tooth', 'Fresh find']);

const normalizeFood = (food, partner) => {
    const plain = typeof food.toObject === 'function' ? food.toObject() : { ...food };
    const resolvedPartner = partner || plain.foodPartner || food.foodPartner;
    const normalized = {
        ...plain,
        foodPartnerName: resolvedPartner?.name || 'Local food maker'
    };
    if (resolvedPartner) {
        normalized.foodPartner = resolvedPartner;
    } else {
        delete normalized.foodPartner;
    }
    return normalized;
};

const parsePagination = (query, defaultLimit = 30, maxLimit = 100) => {
    const page = Math.max(1, Number.parseInt(query?.page, 10) || 1);
    const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query?.limit, 10) || defaultLimit));
    return { page, limit, skip: (page - 1) * limit };
};

async function createFood(req, res) {
    if (!req.file) {
        return res.status(400).json({ message: 'A food video is required' });
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) {
        return res.status(400).json({ message: 'Food name is required (max 120 characters)' });
    }

    const fileUploadResult = await storageService.uploadFile(req.file.buffer, uuid());
    const payload = {
        name,
        description: typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 500) : '',
        video: fileUploadResult.url,
        foodPartner: req.foodPartner._id
    };

    if (req.body?.category) {
        const cat = String(req.body.category).trim();
        payload.category = ALLOWED_CATEGORIES.has(cat) ? cat : 'Fresh find';
    }
    if (req.body?.price !== undefined && req.body.price !== '') {
        const parsedPrice = Number(req.body.price);
        if (Number.isFinite(parsedPrice) && parsedPrice >= 0) payload.price = parsedPrice;
    }
    if (req.body?.restaurantSlug) payload.restaurantSlug = String(req.body.restaurantSlug).trim().slice(0, 80);
    if (req.body?.menuItemId) payload.menuItemId = String(req.body.menuItemId).trim().slice(0, 80);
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
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const filter = {};
    if (category && category !== 'For you' && category !== 'All') {
        filter.category = String(category).slice(0, 40);
    }
    if (restaurant) {
        filter.restaurantSlug = String(restaurant).slice(0, 80);
    }
    if (vegOnly === 'true') {
        filter.vegetarian = true;
    }
    if (maxPrice && Number.isFinite(Number(maxPrice))) {
        filter.price = { $lte: Number(maxPrice) };
    }
    if (q) {
        const escaped = String(q).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (escaped) {
            filter.$or = [
                { name: { $regex: escaped, $options: 'i' } },
                { description: { $regex: escaped, $options: 'i' } },
                { category: { $regex: escaped, $options: 'i' } }
            ];
        }
    }

    const query = foodModel.find(filter).populate('foodPartner', 'name address').sort({ createdAt: -1 });
    if (typeof query.skip === 'function') query.skip(skip);
    if (typeof query.limit === 'function') query.limit(limit);
    const foodItems = await query;

    let likedIds = new Set();
    let savedIds = new Set();
    const actorId = req.user?._id || req.foodPartner?._id;
    const itemIds = foodItems.map((item) => item._id);

    if (actorId && itemIds.length > 0) {
        const [likes, saves] = await Promise.all([
            likeModel.find({ user: actorId, food: { $in: itemIds } }).select('food'),
            saveModel.find({ user: actorId, food: { $in: itemIds } }).select('food')
        ]);
        likedIds = new Set(likes.map((like) => like.food.toString()));
        savedIds = new Set(saves.map((save) => save.food.toString()));
    }

    res.status(200).json({
        message: 'Food items fetched successfully',
        page,
        limit,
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

    const { limit, skip } = parsePagination(req.query, 20, 100);
    const actorId = req.user?._id || req.foodPartner?._id;
    const reviewQuery = reviewModel.find({ food: food._id }).populate('user', 'fullName').sort({ createdAt: -1 });
    if (typeof reviewQuery.skip === 'function') reviewQuery.skip(skip);
    if (typeof reviewQuery.limit === 'function') reviewQuery.limit(limit);

    const [reviews, userReview] = await Promise.all([
        reviewQuery,
        actorId ? reviewModel.findOne({ food: food._id, user: actorId }) : Promise.resolve(null)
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
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const query = reviewModel.find({ food: req.params.foodId }).populate('user', 'fullName').sort({ createdAt: -1 });
    if (typeof query.skip === 'function') query.skip(skip);
    if (typeof query.limit === 'function') query.limit(limit);
    const reviews = await query;
    res.status(200).json({ page, limit, reviews, reviewCount: reviews.length });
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

async function toggleInteraction({ model, counterField, verb, req, res }) {
    const { foodId } = req.body || {};
    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({ message: 'Invalid food ID' });
    }

    const userId = req.user._id;
    const foodExists = await foodModel.findById(foodId).select('_id');
    if (!foodExists) return res.status(404).json({ message: 'Food bite not found' });

    const deleted = await model.deleteOne({ user: userId, food: foodId });
    if (deleted?.deletedCount > 0) {
        const updated = await foodModel.findOneAndUpdate(
            { _id: foodId, [counterField]: { $gt: 0 } },
            { $inc: { [counterField]: -1 } },
            { new: true }
        );
        const count = updated?.[counterField] ?? 0;
        return res.status(200).json({
            message: `Food un${verb}d successfully`,
            [verb]: false,
            foodId,
            [counterField]: count
        });
    }

    try {
        await model.create({ user: userId, food: foodId });
    } catch (err) {
        if (err.code === 11000) {
            const current = await foodModel.findById(foodId).select(counterField);
            return res.status(200).json({
                message: `Food already ${verb}d`,
                [verb]: true,
                foodId,
                [counterField]: current?.[counterField] ?? 0
            });
        }
        throw err;
    }

    const updated = await foodModel.findByIdAndUpdate(
        foodId,
        { $inc: { [counterField]: 1 } },
        { new: true }
    );
    return res.status(201).json({
        message: `Food ${verb}d successfully`,
        [verb]: true,
        foodId,
        [counterField]: updated?.[counterField] ?? 1
    });
}

function likeFood(req, res) {
    return toggleInteraction({ model: likeModel, counterField: 'likeCount', verb: 'like', req, res });
}

function saveFood(req, res) {
    return toggleInteraction({ model: saveModel, counterField: 'savesCount', verb: 'save', req, res });
}

async function getSaveFood(req, res) {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const query = saveModel
        .find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .populate({ path: 'food', populate: { path: 'foodPartner', select: 'name address' } });
    if (typeof query.skip === 'function') query.skip(skip);
    if (typeof query.limit === 'function') query.limit(limit);
    const savedFoods = await query;

    const validSaved = savedFoods.filter((saved) => saved.food);

    res.status(200).json({
        message: 'Saved foods retrieved successfully',
        page,
        limit,
        savedFoods: validSaved.map((saved) => ({ ...saved.toObject(), food: normalizeFood(saved.food) }))
    });
}

async function getMyFoodItems(req, res) {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const foodItems = await foodModel
        .find({ foodPartner: req.foodPartner._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
    res.status(200).json({ page, limit, foodItems });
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
