const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const orderController = require('../controllers/order.controller');

const router = express.Router();

router.get('/', authMiddleware.authUserMiddleware, orderController.listMyOrders);
router.post('/', authMiddleware.authUserMiddleware, orderController.createOrder);
router.patch('/:orderId/status', authMiddleware.authUserMiddleware, orderController.updateOrderStatus);

router.get('/partner', authMiddleware.authFoodPartnerMiddleware, orderController.listPartnerOrders);
router.patch('/:orderId/partner-status', authMiddleware.authFoodPartnerMiddleware, orderController.updatePartnerOrderStatus);

module.exports = router;
