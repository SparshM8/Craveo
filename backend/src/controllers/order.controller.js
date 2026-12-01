const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Order = require('../models/order.model');
const Restaurant = require('../models/restaurant.model');
const MenuItem = require('../models/menu-item.model');
const Food = require('../models/food.model');
const { STARTER_ITEM_PRICES } = require('../db/starterPrices');
const { orderEvents, emitOrderUpdate } = require('../services/orderEvents');

const PROMO_RULES = {
    CRAVE50: { type: 'flat', value: 50, minSubtotal: 199 },
    LUCKNOW20: { type: 'percent', value: 20, maxDiscount: 120, minSubtotal: 249 }
};

function sanitizeOrderResponse(order) {
    if (!order) return order;
    const plain = typeof order.toObject === 'function' ? order.toObject() : { ...order };
    delete plain.idempotencyKey;
    return plain;
}

function calculatePricing(items, mode = 'delivery', promoCode = '') {
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const deliveryFee = mode === 'pickup' || subtotal === 0 || subtotal >= 499 ? 0 : 40;
    const normalizedCode = String(promoCode || '').trim().toUpperCase();
    let discount = 0;

    const rule = PROMO_RULES[normalizedCode];
    if (rule && subtotal >= rule.minSubtotal) {
        if (rule.type === 'flat') {
            discount = Math.min(rule.value, subtotal);
        } else {
            discount = Math.min(Math.round((subtotal * rule.value) / 100), rule.maxDiscount || subtotal);
        }
    }

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxes = taxableAmount > 0 ? Math.round(taxableAmount * 0.05) : 0;
    const total = Math.max(0, taxableAmount + deliveryFee + taxes);

    return {
        subtotal,
        deliveryFee,
        discount,
        taxes,
        total,
        appliedPromo: discount > 0 ? normalizedCode : ''
    };
}

function resolveAuthoritativePrice(rawItem, dbMenuMap, dbFoodMap = new Map()) {
    const itemId = String(rawItem.itemId || rawItem.id || '');
    const selectedOption = rawItem.selectedOption ? String(rawItem.selectedOption).trim() : '';

    const dbItem = dbMenuMap.get(itemId);
    if (dbItem) {
        if (dbItem.available === false) {
            return { error: `${dbItem.name} is currently sold out` };
        }
        const basePrice = Math.round((dbItem.priceMinor || 0) / 100);
        const variant = Array.isArray(dbItem.variants)
            ? dbItem.variants.find((v) => v.name === selectedOption)
            : null;
        const delta = variant ? Math.round((variant.priceDeltaMinor || 0) / 100) : 0;
        return { price: Math.max(0, basePrice + delta), name: dbItem.name };
    }

    const dbFood = dbFoodMap.get(itemId);
    if (dbFood && Number.isFinite(Number(dbFood.price)) && Number(dbFood.price) >= 0) {
        return { price: Number(dbFood.price), name: dbFood.name };
    }

    const starter = STARTER_ITEM_PRICES[itemId];
    if (starter) {
        const delta = selectedOption && starter.variants?.[selectedOption] !== undefined
            ? starter.variants[selectedOption]
            : 0;
        return { price: Math.max(0, starter.base + delta) };
    }

    return { error: `Unknown or unpriced menu item: ${itemId}` };
}

async function createOrder(req, res) {
    const {
        restaurantId,
        restaurantName,
        items,
        mode = 'delivery',
        deliveryAddress = '',
        instructions = '',
        promoCode = '',
        paymentMethod = 'upi',
        eta = '25–35 min',
        reelId,
        idempotencyKey
    } = req.body || {};

    if (!restaurantId || !restaurantName) {
        return res.status(400).json({ message: 'Restaurant details are required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Your bag is empty' });
    }
    if (mode === 'delivery' && !String(deliveryAddress).trim()) {
        return res.status(400).json({ message: 'Delivery address is required' });
    }

    if (idempotencyKey) {
        const existing = await Order.findOne({ user: req.user._id, idempotencyKey: String(idempotencyKey).slice(0, 100) });
        if (existing) {
            return res.status(200).json({ message: 'Order already placed', order: sanitizeOrderResponse(existing) });
        }
    }

    const objectIds = items
        .map((i) => String(i.itemId || i.id || ''))
        .filter((id) => mongoose.isValidObjectId(id));

    const dbMenuMap = new Map();
    const dbFoodMap = new Map();
    if (objectIds.length > 0) {
        const [menuResult, foodResult] = await Promise.all([
            typeof MenuItem.find === 'function' ? MenuItem.find({ _id: { $in: objectIds } }) : Promise.resolve([]),
            typeof Food.find === 'function' ? Food.find({ _id: { $in: objectIds } }) : Promise.resolve([])
        ]);
        const dbItems = typeof menuResult?.lean === 'function' ? await menuResult.lean() : menuResult;
        const dbFoods = typeof foodResult?.lean === 'function' ? await foodResult.lean() : foodResult;
        (dbItems || []).forEach((doc) => dbMenuMap.set(doc._id.toString(), doc));
        (dbFoods || []).forEach((doc) => dbFoodMap.set(doc._id.toString(), doc));
    }

    const sanitizedItems = [];
    for (const item of items) {
        const itemId = String(item.itemId || item.id || '').slice(0, 80);
        const quantity = Number(item.quantity);
        if (!itemId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 50) continue;

        const resolved = resolveAuthoritativePrice(item, dbMenuMap, dbFoodMap);
        if (resolved.error) {
            return res.status(400).json({ message: resolved.error });
        }
        const name = resolved.name || String(item.name || '').trim();
        if (!name) continue;

        sanitizedItems.push({
            itemId,
            name: name.slice(0, 120),
            selectedOption: item.selectedOption ? String(item.selectedOption).trim().slice(0, 60) : '',
            reelId: item.reelId ? String(item.reelId).trim().slice(0, 80) : (reelId ? String(reelId).trim().slice(0, 80) : ''),
            price: resolved.price,
            quantity,
            image: item.image ? String(item.image).slice(0, 500) : undefined
        });
    }

    if (sanitizedItems.length === 0) {
        return res.status(400).json({ message: 'Valid cart items are required' });
    }

    const pricing = calculatePricing(sanitizedItems, mode, promoCode);
    const orderNumber = `CRV-${Date.now().toString().slice(-6)}`;
    const primaryReelId = reelId ? String(reelId).trim().slice(0, 80) : sanitizedItems.find((i) => i.reelId)?.reelId;
    const normalizedMethod = ['upi', 'card', 'cod'].includes(paymentMethod) ? paymentMethod : 'upi';
    const isCod = normalizedMethod === 'cod';

    const order = await Order.create({
        orderNumber,
        user: req.user._id,
        restaurantId: String(restaurantId).slice(0, 80),
        restaurantName: String(restaurantName).trim().slice(0, 120),
        items: sanitizedItems,
        mode: mode === 'pickup' ? 'pickup' : 'delivery',
        deliveryAddress: mode === 'delivery' ? String(deliveryAddress).trim().slice(0, 240) : 'Self pickup at counter',
        instructions: String(instructions || '').trim().slice(0, 200),
        promoCode: pricing.appliedPromo,
        subtotal: pricing.subtotal,
        deliveryFee: pricing.deliveryFee,
        discount: pricing.discount,
        taxes: pricing.taxes,
        total: pricing.total,
        paymentMethod: normalizedMethod,
        paymentStatus: isCod ? 'pending' : 'pending_payment',
        status: 'confirmed',
        eta,
        reelId: primaryReelId || undefined,
        idempotencyKey: idempotencyKey ? String(idempotencyKey).slice(0, 100) : undefined,
        statusHistory: [{
            status: 'confirmed',
            by: req.user._id.toString(),
            note: isCod ? 'COD order placed with kitchen' : 'Order created awaiting payment verification'
        }]
    });

    emitOrderUpdate(order);
    return res.status(201).json({
        message: isCod ? 'Order placed successfully' : 'Order created; complete payment verification',
        order: sanitizeOrderResponse(order),
        paymentIntent: isCod ? null : {
            provider: process.env.RAZORPAY_KEY_ID ? 'razorpay' : 'craveo_sandbox',
            amountMinor: pricing.total * 100,
            currency: 'INR',
            orderId: order._id || order.orderNumber
        }
    });
}

async function verifyOrderPayment(req, res) {
    const { orderId } = req.params;
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, sandboxStatus } = req.body || {};

    const query = mongoose.isValidObjectId(orderId)
        ? { _id: orderId, user: req.user._id }
        : { orderNumber: orderId, user: req.user._id };

    const order = await Order.findOne(query);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.paymentMethod === 'cod') {
        return res.status(400).json({ message: 'Cash on delivery orders do not require online payment verification' });
    }
    if (order.paymentStatus === 'paid') {
        return res.status(200).json({ message: 'Payment already verified', order: sanitizeOrderResponse(order) });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (secret) {
        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            return res.status(400).json({ message: 'Missing Razorpay payment signature fields' });
        }
        const expectedSignature = crypto
            .createHmac('sha256', secret)
            .update(`${razorpayOrderId}|${razorpayPaymentId}`)
            .digest('hex');

        const providedBuf = Buffer.from(String(razorpaySignature));
        const expectedBuf = Buffer.from(expectedSignature);
        const valid = providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
        if (!valid) {
            order.paymentStatus = 'failed';
            await order.save();
            return res.status(400).json({ message: 'Invalid payment signature' });
        }
        order.paymentStatus = 'paid';
        order.paymentRef = String(razorpayPaymentId);
    } else if (process.env.NODE_ENV === 'production') {
        return res.status(503).json({ message: 'Payment gateway is not configured in production' });
    } else {
        if (sandboxStatus === 'failed') {
            order.paymentStatus = 'failed';
            await order.save();
            return res.status(400).json({ message: 'Sandbox payment declined', order: sanitizeOrderResponse(order) });
        }
        order.paymentStatus = 'paid';
        order.paymentRef = razorpayPaymentId ? String(razorpayPaymentId) : `sandbox_${Date.now()}`;
    }

    order.statusHistory.push({
        status: order.status,
        by: req.user._id.toString(),
        note: `Payment verified (${order.paymentRef})`
    });
    await order.save();

    emitOrderUpdate(order);
    return res.status(200).json({ message: 'Payment verified', order: sanitizeOrderResponse(order) });
}

async function listMyOrders(req, res) {
    const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
    const orders = await Order.find({ user: req.user._id })
        .select('-idempotencyKey')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    return res.status(200).json({ page, limit, orders });
}

function streamMyOrders(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const channel = `user:${req.user._id.toString()}`;
    const onOrderUpdate = (payload) => {
        res.write(`event: order-update\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    orderEvents.on(channel, onOrderUpdate);
    const heartbeat = setInterval(() => {
        res.write(': ping\n\n');
    }, 15000);

    req.on('close', () => {
        clearInterval(heartbeat);
        orderEvents.off(channel, onOrderUpdate);
    });
}

const VALID_TRANSITIONS = {
    confirmed: ['preparing', 'cancelled'],
    preparing: ['on_the_way', 'cancelled'],
    on_the_way: ['delivered'],
    delivered: [],
    cancelled: []
};

const CUSTOMER_ALLOWED_STATUSES = new Set(['cancelled']);

async function updateOrderStatus(req, res) {
    const { orderId } = req.params;
    const { status, note } = req.body || {};

    if (!CUSTOMER_ALLOWED_STATUSES.has(status)) {
        return res.status(403).json({ message: 'Customers can only cancel an active order' });
    }

    const query = mongoose.isValidObjectId(orderId)
        ? { _id: orderId, user: req.user._id }
        : { orderNumber: orderId, user: req.user._id };

    const order = await Order.findOne(query);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const allowedNext = VALID_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
        return res.status(400).json({ message: `Cannot transition order from ${order.status} to ${status}` });
    }

    order.status = status;
    if (status === 'cancelled' && order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
    }
    order.statusHistory.push({
        status,
        by: req.user._id.toString(),
        note: note || 'Cancelled by customer'
    });
    await order.save();

    emitOrderUpdate(order);
    return res.status(200).json({ message: 'Order cancelled', order: sanitizeOrderResponse(order) });
}

function buildPartnerAnalytics(orders) {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const reelMap = new Map();

    validOrders.forEach((order) => {
        const orderReelIds = new Set(
            [order.reelId, ...(order.items || []).map((i) => i.reelId)].filter(Boolean)
        );
        orderReelIds.forEach((rId) => {
            const entry = reelMap.get(rId) || { reelId: rId, orders: 0, revenue: 0 };
            entry.orders += 1;
            entry.revenue += order.total || 0;
            reelMap.set(rId, entry);
        });
    });

    const topReels = Array.from(reelMap.values()).sort((a, b) => b.revenue - a.revenue);
    return {
        totalOrders: validOrders.length,
        totalRevenue,
        attributedOrders: validOrders.filter((o) => o.reelId || o.items?.some((i) => i.reelId)).length,
        topReels
    };
}

async function listPartnerOrders(req, res) {
    const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 40));
    const ownedRestaurants = await Restaurant.find({ owner: req.foodPartner._id }).select('_id slug').lean();
    if (!ownedRestaurants.length) {
        return res.status(200).json({
            page,
            limit,
            orders: [],
            analytics: { totalOrders: 0, totalRevenue: 0, attributedOrders: 0, topReels: [] }
        });
    }
    const restaurantKeys = ownedRestaurants.flatMap((r) => [r._id.toString(), r.slug].filter(Boolean));
    const orders = await Order.find({ restaurantId: { $in: restaurantKeys } })
        .select('-idempotencyKey')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    return res.status(200).json({
        page,
        limit,
        orders,
        analytics: buildPartnerAnalytics(orders)
    });
}

async function updatePartnerOrderStatus(req, res) {
    const { orderId } = req.params;
    const { status, note } = req.body || {};

    const ownedRestaurants = await Restaurant.find({ owner: req.foodPartner._id }).select('_id slug').lean();
    const restaurantKeys = new Set(ownedRestaurants.flatMap((r) => [r._id.toString(), r.slug].filter(Boolean)));

    const query = mongoose.isValidObjectId(orderId) ? { _id: orderId } : { orderNumber: orderId };
    const order = await Order.findOne(query);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!restaurantKeys.has(order.restaurantId)) {
        return res.status(403).json({ message: 'Not authorized to update this restaurant order' });
    }

    if (status !== 'cancelled' && order.paymentMethod !== 'cod' && order.paymentStatus !== 'paid') {
        return res.status(400).json({ message: 'Cannot prepare an unpaid online order before payment verification' });
    }

    const allowedNext = VALID_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
        return res.status(400).json({ message: `Cannot transition order from ${order.status} to ${status}` });
    }

    order.status = status;
    if (status === 'delivered' && order.paymentMethod === 'cod') {
        order.paymentStatus = 'paid';
    }
    if (status === 'cancelled' && order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
    }
    order.statusHistory.push({
        status,
        by: req.foodPartner._id.toString(),
        note: note || `Updated by kitchen to ${status.replace(/_/g, ' ')}`
    });
    await order.save();

    emitOrderUpdate(order);
    return res.status(200).json({ message: 'Order status updated', order: sanitizeOrderResponse(order) });
}

module.exports = {
    calculatePricing,
    resolveAuthoritativePrice,
    buildPartnerAnalytics,
    createOrder,
    verifyOrderPayment,
    listMyOrders,
    streamMyOrders,
    updateOrderStatus,
    listPartnerOrders,
    updatePartnerOrderStatus
};
