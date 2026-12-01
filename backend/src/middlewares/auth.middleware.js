const foodPartnerModel = require('../models/foodpartner.model');
const userModel = require('../models/user.model');
const jwt = require('jsonwebtoken');

let warnedShortSecret = false;

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is not configured');
    }
    if (process.env.NODE_ENV === 'production' && secret.length < 32) {
        throw new Error('JWT_SECRET must be at least 32 characters in production');
    }
    if (!warnedShortSecret && secret.length < 16 && process.env.NODE_ENV !== 'test') {
        warnedShortSecret = true;
        console.warn('Security warning: JWT_SECRET should be at least 32 characters.');
    }
    return secret;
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
    // Backward compatibility only when legacy tokens lack a role claim.
    const user = await findWithoutPassword(userModel, decoded.id);
    if (user) return { actor: user, role: 'user' };
    const foodPartner = await findWithoutPassword(foodPartnerModel, decoded.id);
    if (foodPartner) return { actor: foodPartner, role: 'food-partner' };
    return null;
}

function createRoleMiddleware(expectedRole, missingMessage) {
    const targetModel = expectedRole === 'food-partner' ? foodPartnerModel : userModel;
    const targetProp = expectedRole === 'food-partner' ? 'foodPartner' : 'user';

    return async function roleMiddleware(req, res, next) {
        const token = req.cookies?.token;
        if (!token) return res.status(401).json({ message: 'Please login first' });

        try {
            const decoded = jwt.verify(token, getJwtSecret());
            if (decoded.role && decoded.role !== expectedRole) {
                return res.status(403).json({ message: missingMessage });
            }
            const actor = await findWithoutPassword(targetModel, decoded.id);
            if (!actor) return res.status(401).json({ message: missingMessage });
            req[targetProp] = actor;
            req.authRole = expectedRole;
            next();
        } catch {
            return res.status(401).json({ message: 'Invalid token' });
        }
    };
}

const authFoodPartnerMiddleware = createRoleMiddleware('food-partner', 'Food partner login required');
const authUserMiddleware = createRoleMiddleware('user', 'User login required');

async function optionalUserMiddleware(req, res, next) {
    const token = req.cookies?.token;
    if (!token) return next();

    try {
        const resolved = await resolveActorFromToken(token);
        if (resolved?.role === 'user') {
            req.user = resolved.actor;
            req.authRole = 'user';
        } else if (resolved?.role === 'food-partner') {
            req.foodPartner = resolved.actor;
            req.authRole = 'food-partner';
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
