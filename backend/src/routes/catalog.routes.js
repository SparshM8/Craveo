const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const {
    listRestaurants,
    getRestaurant,
    getRestaurantMenu,
    createMenuItem,
    toggleMenuItemAvailability,
    claimOrCreateRestaurant,
    getRestaurantReviews,
    createRestaurantReview
} = require('../controllers/catalog.controller');

const router = express.Router();

router.get('/restaurants', authMiddleware.optionalUserMiddleware, listRestaurants);
router.post('/restaurants/claim', authMiddleware.authFoodPartnerMiddleware, claimOrCreateRestaurant);
router.get('/restaurants/:id', getRestaurant);
router.get('/restaurants/:id/menu', getRestaurantMenu);
router.post('/restaurants/:id/menu', authMiddleware.authFoodPartnerMiddleware, createMenuItem);
router.patch('/menu-items/:itemId', authMiddleware.authFoodPartnerMiddleware, toggleMenuItemAvailability);

router.get('/restaurants/:id/reviews', getRestaurantReviews);
router.post('/restaurants/:id/reviews', authMiddleware.authUserMiddleware, createRestaurantReview);

module.exports = router;
