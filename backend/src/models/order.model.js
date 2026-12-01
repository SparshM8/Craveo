const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    itemId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    image: String
}, { _id: false });

const orderStatusEventSchema = new mongoose.Schema({
    status: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    orderNumber: { type: String, required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true, index: true },
    restaurantId: { type: String, required: true, index: true },
    restaurantName: { type: String, required: true },
    items: { type: [orderItemSchema], required: true },
    mode: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    deliveryAddress: { type: String, default: '' },
    instructions: { type: String, default: '' },
    promoCode: { type: String, default: '' },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    taxes: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['upi', 'card', 'cod'], default: 'upi' },
    paymentStatus: { type: String, enum: ['paid', 'pending', 'refunded'], default: 'paid' },
    status: {
        type: String,
        enum: ['confirmed', 'preparing', 'on_the_way', 'delivered', 'cancelled'],
        default: 'confirmed',
        index: true
    },
    eta: { type: String, default: '25–35 min' },
    reelId: { type: String },
    idempotencyKey: { type: String, sparse: true, index: true },
    statusHistory: { type: [orderStatusEventSchema], default: [] }
}, {
    timestamps: true
});

module.exports = mongoose.model('order', orderSchema);
