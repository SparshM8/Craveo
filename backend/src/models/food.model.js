const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    video: {
        type: String,
        required: true
    },
    image: {
        type: String
    },
    description: {
        type: String,
        trim: true
    },
    category: {
        type: String,
        default: 'Fresh find',
        index: true
    },
    price: {
        type: Number,
        min: 0
    },
    restaurant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'restaurant'
    },
    restaurantSlug: {
        type: String,
        index: true
    },
    menuItemId: {
        type: String
    },
    vegetarian: {
        type: Boolean,
        default: true
    },
    spiceLevel: {
        type: Number,
        min: 0,
        max: 5,
        default: 2
    },
    cravingTags: {
        type: [String],
        default: []
    },
    sourceType: {
        type: String,
        enum: ['restaurant', 'customer', 'creator', 'editorial'],
        default: 'restaurant'
    },
    foodPartner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'foodpartner'
    },
    likeCount: {
        type: Number,
        default: 0
    },
    savesCount: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

const foodModel = mongoose.model('food', foodSchema);

module.exports = foodModel;
