const mongoose = require('mongoose');
const Restaurant = require('../models/restaurant.model');
const MenuItem = require('../models/menu-item.model');
const RestaurantReview = require('../models/restaurant-review.model');
const Order = require('../models/order.model');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toSlug = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const findRestaurantByIdOrSlug = async (idOrSlug) => {
    if (mongoose.isValidObjectId(idOrSlug)) {
        return Restaurant.findOne({ $or: [{ _id: idOrSlug }, { slug: idOrSlug }] });
    }
    return Restaurant.findOne({ slug: idOrSlug });
};

const listRestaurants = async (req, res) => {
    const { city = 'Lucknow', area, category, q, lat, lng, radius = 12000, limit = 40, page = 1, mine } = req.query;
    const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 40));
    const filter = { city, status: { $in: ['open', 'paused'] } };
    if (mine === 'true' && req.foodPartner?._id) {
        filter.owner = req.foodPartner._id;
    }
    if (area && area !== 'all') filter.area = toSlug(area);
    if (category && category !== 'All food') {
        filter.cuisines = { $regex: new RegExp(escapeRegex(category), 'i') };
    }
    if (q) {
        const safeQ = escapeRegex(String(q).trim().slice(0, 80));
        if (safeQ) {
            filter.$or = [
                { name: { $regex: safeQ, $options: 'i' } },
                { cuisines: { $regex: safeQ, $options: 'i' } },
                { area: { $regex: safeQ, $options: 'i' } }
            ];
        }
    }

    if (lat && lng) {
        filter.location = {
            $near: {
                $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
                $maxDistance: Math.min(Number(radius) || 12000, 50000)
            }
        };
    }

    const query = Restaurant.find(filter)
        .sort({ openNow: -1, 'ratings.craveo.rating': -1 })
        .skip((parsedPage - 1) * parsedLimit)
        .limit(parsedLimit)
        .lean();

    const restaurants = await query;

    return res.json({ city, page: parsedPage, limit: parsedLimit, restaurants, source: 'craveo-canonical-catalog' });
};

const getRestaurant = async (req, res) => {
    const restaurant = await findRestaurantByIdOrSlug(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });

    const menuItems = await MenuItem.find({ restaurant: restaurant._id })
        .sort({ available: -1, category: 1, name: 1 })
        .lean();

    return res.json({
        restaurant: restaurant.toObject(),
        menuItems,
        source: 'craveo-canonical-catalog'
    });
};

const getRestaurantMenu = async (req, res) => {
    const restaurant = await findRestaurantByIdOrSlug(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });

    const { category, vegetarian, q } = req.query;
    const filter = { restaurant: restaurant._id };
    if (category) filter.category = String(category);
    if (vegetarian === 'true') filter.vegetarian = true;
    if (q) {
        const safeQ = escapeRegex(String(q).trim().slice(0, 80));
        if (safeQ) {
            filter.$or = [
                { name: { $regex: safeQ, $options: 'i' } },
                { description: { $regex: safeQ, $options: 'i' } }
            ];
        }
    }

    const menuItems = await MenuItem.find(filter).sort({ category: 1, name: 1 }).lean();
    return res.json({ restaurantId: restaurant._id, slug: restaurant.slug, menuItems });
};

const createMenuItem = async (req, res) => {
    const restaurant = await findRestaurantByIdOrSlug(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });
    if (restaurant.owner && restaurant.owner.toString() !== req.foodPartner._id.toString()) {
        return res.status(403).json({ message: 'Not authorized to manage this restaurant menu' });
    }

    const { name, description, category, price, vegetarian, spiceLevel, imageUrl } = req.body || {};
    if (!name?.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
        return res.status(400).json({ message: 'Dish name and a valid positive price are required' });
    }

    const menuItem = await MenuItem.create({
        restaurant: restaurant._id,
        name: name.trim().slice(0, 120),
        description: typeof description === 'string' ? description.trim().slice(0, 400) : '',
        category: category?.trim().slice(0, 60) || 'Popular',
        priceMinor: Math.round(Number(price) * 100),
        vegetarian: Boolean(vegetarian),
        spiceLevel: Number.isFinite(Number(spiceLevel)) ? Number(spiceLevel) : 2,
        imageUrl
    });

    return res.status(201).json({ message: 'Menu item added', menuItem });
};

const toggleMenuItemAvailability = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(400).json({ message: 'Invalid menu item ID' });
    }
    const item = await MenuItem.findById(req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Menu item not found' });

    const restaurant = await Restaurant.findById(item.restaurant);
    if (!restaurant || (restaurant.owner && restaurant.owner.toString() !== req.foodPartner._id.toString())) {
        return res.status(403).json({ message: 'Not authorized to manage this menu item' });
    }

    item.available = req.body?.available !== undefined ? Boolean(req.body.available) : !item.available;
    if (req.body?.freshBatch !== undefined) {
        item.freshBatch = {
            active: Boolean(req.body.freshBatch.active),
            label: req.body.freshBatch.label ? String(req.body.freshBatch.label).trim().slice(0, 80) : 'Fresh kitchen batch',
            remaining: Number.isFinite(Number(req.body.freshBatch.remaining)) ? Number(req.body.freshBatch.remaining) : 12,
        };
    }
    await item.save();
    return res.status(200).json({ message: 'Menu item updated', menuItem: item });
};

const claimOrCreateRestaurant = async (req, res) => {
    const { name, area, address, cuisines, priceBand, description, lat, lng } = req.body || {};
    if (!name?.trim() || !area?.trim() || !address?.trim()) {
        return res.status(400).json({ message: 'Restaurant name, area, and address are required' });
    }

    const baseSlug = toSlug(name);
    const suffix = Math.random().toString(36).slice(2, 6);
    const slug = `${baseSlug}-${suffix}`;
    const coords = Number.isFinite(Number(lng)) && Number.isFinite(Number(lat))
        ? [Number(lng), Number(lat)]
        : [80.9462, 26.8467];

    const restaurant = await Restaurant.create({
        name: name.trim().slice(0, 120),
        slug,
        city: 'Lucknow',
        area: toSlug(area),
        address: address.trim().slice(0, 240),
        cuisines: Array.isArray(cuisines) ? cuisines : String(cuisines || 'Awadhi').split(',').map((s) => s.trim()).filter(Boolean),
        description: description?.trim().slice(0, 400) || '',
        priceBand: ['₹', '₹₹', '₹₹₹', '₹₹₹₹'].includes(priceBand) ? priceBand : '₹₹',
        location: { type: 'Point', coordinates: coords },
        openNow: true,
        status: 'open',
        etaMinutes: { min: 25, max: 35 },
        owner: req.foodPartner._id
    });

    return res.status(201).json({ message: 'Restaurant claimed and published', restaurant });
};

const getRestaurantReviews = async (req, res) => {
    const restaurantKey = String(req.params.id).slice(0, 80);
    const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
    const reviews = await RestaurantReview.find({ restaurantId: restaurantKey })
        .populate('user', 'fullName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    const averageRating = reviews.length
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
        : null;
    return res.status(200).json({ page, limit, reviews, reviewCount: reviews.length, averageRating });
};

const createRestaurantReview = async (req, res) => {
    const restaurantKey = String(req.params.id).slice(0, 80);
    const { rating, comment } = req.body || {};
    const parsedRating = Number(rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ message: 'Rating must be a whole number from 1 to 5' });
    }
    if (typeof comment !== 'string' || comment.trim().length < 3 || comment.trim().length > 500) {
        return res.status(400).json({ message: 'Review must be between 3 and 500 characters' });
    }

    const hasOrder = await Order.findOne({
        user: req.user._id,
        restaurantId: restaurantKey,
        status: { $ne: 'cancelled' }
    }).select('_id');

    const review = await RestaurantReview.findOneAndUpdate(
        { restaurantId: restaurantKey, user: req.user._id },
        { rating: parsedRating, comment: comment.trim(), verifiedOrder: Boolean(hasOrder) },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).populate('user', 'fullName');

    return res.status(201).json({ message: 'Restaurant review saved', review });
};

module.exports = {
    listRestaurants,
    getRestaurant,
    getRestaurantMenu,
    createMenuItem,
    toggleMenuItemAvailability,
    claimOrCreateRestaurant,
    getRestaurantReviews,
    createRestaurantReview
};
