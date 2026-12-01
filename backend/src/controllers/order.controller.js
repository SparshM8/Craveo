const mongoose = require('mongoose');
const Order = require('../models/order.model');
const Restaurant = require('../models/restaurant.model');

const PROMO_RULES = {
    CRAVE50: { type: 'flat', value: 50, minSubtotal: 199 },
    LUCKNOW20: { type: 'percent', value: 20, maxDiscount: 120, minSubtotal: 249 }
};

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
        const existing = await Order.findOne({ user: req.user._id, idempotencyKey: String(idempotencyKey) });
        if (existing) {
            return res.status(200).json({ message: 'Order already placed', order: existing });
        }
    }

    const sanitizedItems = items
        .map((item) => ({
            itemId: String(item.itemId || item.id || ''),
            name: String(item.name || '').trim(),
            price: Number(item.price),
            quantity: Number(item.quantity),
            image: item.image ? String(item.image) : undefined
        }))
        .filter((item) => item.itemId && item.name && Number.isFinite(item.price) && item.price >= 0 && Number.isInteger(item.quantity) && item.quantity > 0);

    if (sanitizedItems.length === 0) {
        return res.status(400).json({ message: 'Valid cart items are required' });
    }

    const pricing = calculatePricing(sanitizedItems, mode, promoCode);
    const orderNumber = `CRV-${Date.now().toString().slice(-6)}`;

    const order = await Order.create({
        orderNumber,
        user: req.user._id,
        restaurantId: String(restaurantId),
        restaurantName: String(restaurantName).trim(),
        items: sanitizedItems,
        mode: mode === 'pickup' ? 'pickup' : 'delivery',
        deliveryAddress: mode === 'delivery' ? String(deliveryAddress).trim() : 'Self pickup at counter',
        instructions: String(instructions || '').trim().slice(0, 200),
        promoCode: pricing.appliedPromo,
        subtotal: pricing.subtotal,
        deliveryFee: pricing.deliveryFee,
        discount: pricing.discount,
        taxes: pricing.taxes,
        total: pricing.total,
        paymentMethod: ['upi', 'card', 'cod'].includes(paymentMethod) ? paymentMethod : 'upi',
        paymentStatus: paymentMethod === 'cod' ? 'pending' : 'paid',
        status: 'confirmed',
        eta,
        reelId: reelId ? String(reelId) : undefined,
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
        statusHistory: [{ status: 'confirmed', note: 'Order confirmed with kitchen' }]
    });

    return res.status(201).json({ message: 'Order placed successfully', order });
}

async function listMyOrders(req, res) {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ orders });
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
        note: note || 'Cancelled by customer'
    });
    await order.save();

    return res.status(200).json({ message: 'Order cancelled', order });
}

async function listPartnerOrders(req, res) {
    const ownedRestaurants = await Restaurant.find({ owner: req.foodPartner._id }).select('_id slug').lean();
    if (!ownedRestaurants.length) {
        return res.status(200).json({ orders: [] });
    }
    const restaurantKeys = ownedRestaurants.flatMap((r) => [r._id.toString(), r.slug].filter(Boolean));
    const orders = await Order.find({ restaurantId: { $in: restaurantKeys } }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ orders });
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
        note: note || `Updated by kitchen to ${status.replace(/_/g, ' ')}`
    });
    await order.save();

    return res.status(200).json({ message: 'Order status updated', order });
}

module.exports = {
    calculatePricing,
    createOrder,
    listMyOrders,
    updateOrderStatus,
    listPartnerOrders,
    updatePartnerOrderStatus
};
