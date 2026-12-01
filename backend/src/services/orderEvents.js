const { EventEmitter } = require('node:events');

const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);

function emitOrderUpdate(order) {
    if (!order || !order.user) return;
    orderEvents.emit(`user:${order.user.toString()}`, {
        orderId: order._id?.toString(),
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        updatedAt: order.updatedAt || new Date().toISOString()
    });
}

module.exports = { orderEvents, emitOrderUpdate };
