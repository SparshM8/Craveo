const foodPartnerModel = require('../models/foodpartner.model');
const userModel = require('../models/user.model');
const jwt = require('jsonwebtoken');

function getJwtSecret() {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not configured');
    }
    return process.env.JWT_SECRET;
}

async function findWithoutPassword(model, id) {
    const query = model.findById(id);
    const doc = query && typeof query.select === 'function' ? await query.select('-password') : await query;
    if (!doc) return null;
    if (typeof doc.toObject === 'function') {
        const plain = doc.toObject();
        delete plain.password;
        return plain;
    }
    if (doc.password !== undefined) {
        const clone = { ...doc };
        delete clone.password;
        return clone;
    }
    return doc;
}

async function resolveActorFromToken(token) {
    if (!token) return null;
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role === 'food-partner') {
        const foodPartner = await findWithoutPassword(foodPartnerModel, decoded.id);
        return foodPartner ? { actor: foodPartner, role: 'food-partner' } : null;
    }
    if (decoded.role === 'user') {
        const user = await findWithoutPassword(userModel, decoded.id);
        return user ? { actor: user, role: 'user' } : null;
    }
    // Backward compatibility for tokens issued without a role claim.
    const user = await findWithoutPassword(userModel, decoded.id);
    if (user) return { actor: user, role: 'user' };
    const foodPartner = await findWithoutPassword(foodPartnerModel, decoded.id);
    if (foodPartner) return { actor: foodPartner, role: 'food-partner' };
    return null;
}

async function authFoodPartnerMiddleware(req, res, next) {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: 'Please login first' });

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        const foodPartner = await findWithoutPassword(foodPartnerModel, decoded.id);
        if (!foodPartner) return res.status(401).json({ message: 'Food partner login required' });
        req.foodPartner = foodPartner;
        next();
    } catch {
        return res.status(401).json({ message: 'Invalid token' });
    }
}

async function authUserMiddleware(req, res, next) {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: 'Please login first' });

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await findWithoutPassword(userModel, decoded.id);
        if (!user) return res.status(401).json({ message: 'User login required' });
        req.user = user;
        next();
    } catch {
        return res.status(401).json({ message: 'Invalid token' });
    }
}

async function optionalUserMiddleware(req, res, next) {
    const token = req.cookies?.token;
    if (!token) return next();

    try {
        const resolved = await resolveActorFromToken(token);
        if (resolved?.role === 'user') {
            req.user = resolved.actor;
        } else if (resolved?.role === 'food-partner') {
            req.foodPartner = resolved.actor;
        }
    } catch {
        // Ignore expired/invalid tokens on public discovery endpoints.
    }
    next();
}

module.exports = {
    getJwtSecret,
    resolveActorFromToken,
    authFoodPartnerMiddleware,
    authUserMiddleware,
    optionalUserMiddleware
};
