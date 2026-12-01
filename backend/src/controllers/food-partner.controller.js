const mongoose = require('mongoose');
const foodPartnerModel = require('../models/foodpartner.model');
const foodModel = require('../models/food.model');

async function getFoodPartnerById(req, res) {
    const foodPartnerId = req.params.id;
    if (!mongoose.isValidObjectId(foodPartnerId)) {
        return res.status(400).json({ message: 'Invalid food partner ID' });
    }

    const [foodPartner, foodItemsByFoodPartner] = await Promise.all([
        foodPartnerModel.findById(foodPartnerId).select('-password'),
        foodModel.find({ foodPartner: foodPartnerId }).sort({ createdAt: -1 })
    ]);

    if (!foodPartner) {
        return res.status(404).json({ message: 'Food partner not found' });
    }

    const totalLikes = foodItemsByFoodPartner.reduce((sum, item) => sum + (item.likeCount || 0), 0);
    const totalSaves = foodItemsByFoodPartner.reduce((sum, item) => sum + (item.savesCount || 0), 0);

    res.status(200).json({
        message: 'Food partner retrieved successfully',
        foodPartner: {
            ...foodPartner.toObject(),
            totalMeals: foodItemsByFoodPartner.length,
            customersServed: totalLikes + totalSaves,
            foodItems: foodItemsByFoodPartner
        }
    });
}

module.exports = {
    getFoodPartnerById
};
