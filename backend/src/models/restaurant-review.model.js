const mongoose = require('mongoose');

const restaurantReviewSchema = new mongoose.Schema({
    restaurantId: {
        type: String,
        required: true,
        index: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true,
        index: true
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    comment: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500
    },
    verifiedOrder: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

restaurantReviewSchema.index({ restaurantId: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('restaurantreview', restaurantReviewSchema);
