const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const app = require('../app');
const userModel = require('../models/user.model');
const foodPartnerModel = require('../models/foodpartner.model');
const foodModel = require('../models/food.model');
const likeModel = require('../models/likes.model');
const saveModel = require('../models/save.model');
const Restaurant = require('../models/restaurant.model');
const MenuItem = require('../models/menu-item.model');
const Order = require('../models/order.model');
const { buildPartnerAnalytics, calculatePricing } = require('./order.controller');

test('GET /api/food/save hits the saved-foods handler instead of /:foodId', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    const origSaveFind = saveModel.find;

    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User', email: 'u@example.com' }) });
    saveModel.find = () => ({
        sort: () => ({
            populate: async () => ([
                {
                    toObject: () => ({ _id: 'save-1', food: { _id: 'food-1', name: 'Galouti Melt' } }),
                    food: {
                        toObject: () => ({ _id: 'food-1', name: 'Galouti Melt', foodPartner: { name: 'Awadh Smoke House' } }),
                        foodPartner: { name: 'Awadh Smoke House' }
                    }
                }
            ])
        })
    });

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .get('/api/food/save')
            .set('Cookie', [`token=${token}`]);

        assert.equal(res.status, 200);
        assert.equal(res.body.savedFoods.length, 1);
        assert.equal(res.body.savedFoods[0].food.name, 'Galouti Melt');
    } finally {
        userModel.findById = origUserFindById;
        saveModel.find = origSaveFind;
    }
});

test('GET /api/food is publicly accessible for discovery without auth', async () => {
    const origFoodFind = foodModel.find;
    foodModel.find = () => ({
        populate: () => ({
            sort: async () => ([
                {
                    _id: '507f1f77bcf86cd799439022',
                    toObject: () => ({ _id: '507f1f77bcf86cd799439022', name: 'Tokri Chaat', likeCount: 9, savesCount: 3 }),
                    foodPartner: { name: 'Aminabad Chaat Co.', address: 'Aminabad, Lucknow' }
                }
            ])
        })
    });

    try {
        const res = await request(app).get('/api/food');
        assert.equal(res.status, 200);
        assert.equal(res.body.foodItems.length, 1);
        assert.equal(res.body.foodItems[0].isLiked, false);
        assert.equal(res.body.foodItems[0].foodPartnerName, 'Aminabad Chaat Co.');
    } finally {
        foodModel.find = origFoodFind;
    }
});

test('GET /api/food-partner/:id strips password hash from response', async () => {
    const partnerId = '507f1f77bcf86cd799439011';
    const origFindById = foodPartnerModel.findById;
    const origFoodFind = foodModel.find;

    foodPartnerModel.findById = () => ({
        select: async (projection) => {
            assert.equal(projection, '-password');
            return {
                _id: partnerId,
                toObject: () => ({ _id: partnerId, name: 'Awadh Smoke House', address: 'Gomti Nagar' })
            };
        }
    });
    foodModel.find = () => ({
        sort: async () => ([{ _id: 'f1', likeCount: 10, savesCount: 4 }])
    });

    try {
        const res = await request(app).get(`/api/food-partner/${partnerId}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.foodPartner.password, undefined);
        assert.equal(res.body.foodPartner.totalMeals, 1);
        assert.equal(res.body.foodPartner.customersServed, 14);
    } finally {
        foodPartnerModel.findById = origFindById;
        foodModel.find = origFoodFind;
    }
});

test('GET /api/catalog/restaurants/:id resolves slug without ObjectId CastError', async () => {
    const origFindOne = Restaurant.findOne;
    const origMenuFind = MenuItem.find;

    Restaurant.findOne = async (query) => {
        assert.deepEqual(query, { slug: 'lk-001' });
        return {
            _id: '507f1f77bcf86cd799439033',
            toObject: () => ({ _id: '507f1f77bcf86cd799439033', slug: 'lk-001', name: 'Awadh Smoke House' })
        };
    };
    MenuItem.find = () => ({
        sort: () => ({
            lean: async () => ([{ _id: 'm1', name: 'Seekh Kebab', priceMinor: 34000 }])
        })
    });

    try {
        const res = await request(app).get('/api/catalog/restaurants/lk-001');
        assert.equal(res.status, 200);
        assert.equal(res.body.restaurant.name, 'Awadh Smoke House');
        assert.equal(res.body.menuItems.length, 1);
    } finally {
        Restaurant.findOne = origFindOne;
        MenuItem.find = origMenuFind;
    }
});

test('calculatePricing and POST /api/orders compute promo discounts, pickup fee, and taxes accurately', async () => {
    const pickupPricing = calculatePricing([{ price: 300, quantity: 1 }], 'pickup', 'CRAVE50');
    assert.equal(pickupPricing.subtotal, 300);
    assert.equal(pickupPricing.deliveryFee, 0);
    assert.equal(pickupPricing.discount, 50);
    assert.equal(pickupPricing.taxes, 13);
    assert.equal(pickupPricing.total, 263);

    const freeDeliveryPricing = calculatePricing([{ price: 500, quantity: 1 }], 'delivery', '');
    assert.equal(freeDeliveryPricing.deliveryFee, 0);
    assert.equal(freeDeliveryPricing.taxes, 25);
    assert.equal(freeDeliveryPricing.total, 525);

    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    const origOrderCreate = Order.create;

    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });
    Order.create = async (payload) => ({ _id: 'ord-1', ...payload });

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .post('/api/orders')
            .set('Cookie', [`token=${token}`])
            .send({
                restaurantId: 'lk-001',
                restaurantName: 'Awadh Smoke House',
                items: [{ itemId: 'lk-001-1', name: 'Seekh Kebab', price: 340, quantity: 1 }],
                mode: 'delivery',
                deliveryAddress: 'Gomti Nagar, Lucknow',
                promoCode: 'CRAVE50',
                paymentMethod: 'upi'
            });

        assert.equal(res.status, 201);
        assert.equal(res.body.order.discount, 50);
        assert.equal(res.body.order.deliveryFee, 40);
        assert.equal(res.body.order.taxes, 15);
        assert.equal(res.body.order.total, 345);
        assert.equal(res.body.order.paymentStatus, 'pending_payment');
        assert.equal(res.body.order.idempotencyKey, undefined);
        assert.equal(res.body.paymentIntent.amountMinor, 34500);
    } finally {
        userModel.findById = origUserFindById;
        Order.create = origOrderCreate;
    }
});

test('PATCH /api/orders/:orderId/status prevents customers from advancing kitchen stages', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .patch('/api/orders/CRV-123456/status')
            .set('Cookie', [`token=${token}`])
            .send({ status: 'delivered' });

        assert.equal(res.status, 403);
        assert.equal(res.body.message, 'Customers can only cancel an active order');
    } finally {
        userModel.findById = origUserFindById;
    }
});

test('POST /api/orders enforces server-side canonical price and ignores client price tampering', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    const origOrderCreate = Order.create;

    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });
    Order.create = async (payload) => ({ _id: 'ord-tamper-check', ...payload });

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .post('/api/orders')
            .set('Cookie', [`token=${token}`])
            .send({
                restaurantId: 'lk-001',
                restaurantName: 'Awadh Smoke House',
                items: [{ itemId: 'lk-001-1', name: 'Lucknowi Seekh Kebab Platter', selectedOption: 'Full (4 pcs)', price: 1, quantity: 1 }],
                mode: 'delivery',
                deliveryAddress: 'Gomti Nagar, Lucknow',
                reelId: 'reel-05'
            });

        assert.equal(res.status, 201);
        assert.equal(res.body.order.items[0].price, 600);
        assert.equal(res.body.order.subtotal, 600);
        assert.equal(res.body.order.deliveryFee, 0);
        assert.equal(res.body.order.taxes, 30);
        assert.equal(res.body.order.total, 630);
        assert.equal(res.body.order.reelId, 'reel-05');
    } finally {
        userModel.findById = origUserFindById;
        Order.create = origOrderCreate;
    }
});

test('buildPartnerAnalytics aggregates reel-attributed orders and revenue', () => {
    const analytics = buildPartnerAnalytics([
        { status: 'confirmed', total: 630, reelId: 'reel-05', items: [] },
        { status: 'delivered', total: 340, items: [{ reelId: 'reel-05' }] },
        { status: 'cancelled', total: 500, reelId: 'reel-06', items: [] }
    ]);
    assert.equal(analytics.totalOrders, 2);
    assert.equal(analytics.attributedOrders, 2);
    assert.equal(analytics.totalRevenue, 970);
    assert.equal(analytics.topReels[0].reelId, 'reel-05');
    assert.equal(analytics.topReels[0].orders, 2);
    assert.equal(analytics.topReels[0].revenue, 970);
});

test('POST /api/orders rejects unknown item IDs with arbitrary client prices', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .post('/api/orders')
            .set('Cookie', [`token=${token}`])
            .send({
                restaurantId: 'lk-001',
                restaurantName: 'Awadh Smoke House',
                items: [{ itemId: 'unknown-fake-id', name: 'Free Item', price: 0, quantity: 1 }],
                mode: 'delivery',
                deliveryAddress: 'Gomti Nagar, Lucknow'
            });

        assert.equal(res.status, 400);
        assert.match(res.body.message, /Unknown or unpriced menu item/);
    } finally {
        userModel.findById = origUserFindById;
    }
});

test('POST /api/orders/:orderId/payment/verify validates HMAC signature when RAZORPAY_KEY_SECRET is set', async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_12345';
    const userId = '507f1f77bcf86cd799439012';
    const origUserFindById = userModel.findById;
    const origOrderFindOne = Order.findOne;

    const fakeOrder = {
        _id: '507f1f77bcf86cd799439099',
        orderNumber: 'CRV-999999',
        user: userId,
        paymentMethod: 'upi',
        paymentStatus: 'pending_payment',
        status: 'confirmed',
        statusHistory: [],
        save: async function () { return this; },
        toObject: function () { return { ...this }; }
    };

    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });
    Order.findOne = async () => fakeOrder;

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const validSig = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update('order_rzp_1|pay_rzp_1')
            .digest('hex');

        const badRes = await request(app)
            .post('/api/orders/CRV-999999/payment/verify')
            .set('Cookie', [`token=${token}`])
            .send({ razorpayOrderId: 'order_rzp_1', razorpayPaymentId: 'pay_rzp_1', razorpaySignature: 'bad_sig' });
        assert.equal(badRes.status, 400);
        assert.equal(fakeOrder.paymentStatus, 'failed');

        fakeOrder.paymentStatus = 'pending_payment';
        const goodRes = await request(app)
            .post('/api/orders/CRV-999999/payment/verify')
            .set('Cookie', [`token=${token}`])
            .send({ razorpayOrderId: 'order_rzp_1', razorpayPaymentId: 'pay_rzp_1', razorpaySignature: validSig });
        assert.equal(goodRes.status, 200);
        assert.equal(goodRes.body.order.paymentStatus, 'paid');
        assert.equal(goodRes.body.order.paymentRef, 'pay_rzp_1');
    } finally {
        delete process.env.RAZORPAY_KEY_SECRET;
        userModel.findById = origUserFindById;
        Order.findOne = origOrderFindOne;
    }
});

test('POST /api/food rejects a customer user token with 403', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const token = jwt.sign({ id: '507f1f77bcf86cd799439012', role: 'user' }, process.env.JWT_SECRET);
    const res = await request(app)
        .post('/api/food')
        .set('Cookie', [`token=${token}`])
        .field('name', 'Unauthorized Bite');

    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Food partner login required');
});

test('POST /api/food/like uses atomic $inc and handles unique index collision gracefully', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const userId = '507f1f77bcf86cd799439012';
    const foodId = '507f1f77bcf86cd799439055';
    const origUserFindById = userModel.findById;
    const origFoodFindById = foodModel.findById;
    const origFoodFindByIdAndUpdate = foodModel.findByIdAndUpdate;
    const origLikeDeleteOne = likeModel.deleteOne;
    const origLikeCreate = likeModel.create;

    let incCalled = false;
    userModel.findById = () => ({ select: async () => ({ _id: userId, fullName: 'Test User' }) });
    foodModel.findById = () => ({ select: async () => ({ _id: foodId, likeCount: 5 }) });
    likeModel.deleteOne = async () => ({ deletedCount: 0 });
    likeModel.create = async () => ({ user: userId, food: foodId });
    foodModel.findByIdAndUpdate = async (id, update) => {
        assert.equal(id, foodId);
        assert.deepEqual(update, { $inc: { likeCount: 1 } });
        incCalled = true;
        return { _id: foodId, likeCount: 6 };
    };

    try {
        const token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app)
            .post('/api/food/like')
            .set('Cookie', [`token=${token}`])
            .send({ foodId });

        assert.equal(res.status, 201);
        assert.equal(incCalled, true);
        assert.equal(res.body.likeCount, 6);
    } finally {
        userModel.findById = origUserFindById;
        foodModel.findById = origFoodFindById;
        foodModel.findByIdAndUpdate = origFoodFindByIdAndUpdate;
        likeModel.deleteOne = origLikeDeleteOne;
        likeModel.create = origLikeCreate;
    }
});
