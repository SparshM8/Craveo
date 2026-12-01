const express = require('express');
const foodController = require('../controllers/food.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const multer = require('multer');

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 100 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('video/')) {
            return cb(null, true);
        }
        const error = new Error('Please upload a valid video file');
        error.statusCode = 400;
        return cb(error);
    }
});

/* POST /api/food/ [protected: food partner] */
router.post(
    '/',
    authMiddleware.authFoodPartnerMiddleware,
    upload.single('mama'),
    foodController.createFood
);

/* GET /api/food/ [public discovery with optional auth enrichment] */
router.get(
    '/',
    authMiddleware.optionalUserMiddleware,
    foodController.getFoodItems
);

/* Static /mine and /save routes MUST be registered before /:foodId */
router.get(
    '/mine',
    authMiddleware.authFoodPartnerMiddleware,
    foodController.getMyFoodItems
);

router.get(
    '/save',
    authMiddleware.authUserMiddleware,
    foodController.getSaveFood
);

router.post(
    '/save',
    authMiddleware.authUserMiddleware,
    foodController.saveFood
);

router.post(
    '/like',
    authMiddleware.authUserMiddleware,
    foodController.likeFood
);

router.get(
    '/:foodId/reviews',
    authMiddleware.optionalUserMiddleware,
    foodController.getFoodReviews
);

router.post(
    '/:foodId/reviews',
    authMiddleware.authUserMiddleware,
    foodController.createReview
);

router.get(
    '/:foodId',
    authMiddleware.optionalUserMiddleware,
    foodController.getFoodById
);

router.delete(
    '/:foodId',
    authMiddleware.authFoodPartnerMiddleware,
    foodController.deleteFood
);

module.exports = router;
