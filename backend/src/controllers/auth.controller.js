const userModel = require('../models/user.model');
const foodPartnerModel = require('../models/foodpartner.model');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getJwtSecret, resolveActorFromToken } = require('../middlewares/auth.middleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getCookieOptions() {
    const isProd = process.env.NODE_ENV === 'production';
    return {
        httpOnly: true,
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000
    };
}

function signSessionToken(id, role) {
    return jwt.sign({ id, role }, getJwtSecret(), { expiresIn: '7d' });
}

function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validateCredentials(email, password, isRegistration = false) {
    const normalizedEmail = normalizeEmail(email);
    if (!EMAIL_REGEX.test(normalizedEmail)) {
        return { error: 'Please enter a valid email address' };
    }
    if (typeof password !== 'string' || password.length > 128) {
        return { error: 'Invalid password format' };
    }
    if (isRegistration && password.length < 8) {
        return { error: 'Password must be at least 8 characters' };
    }
    if (!isRegistration && password.length < 6) {
        return { error: 'Password must be at least 6 characters' };
    }
    return { normalizedEmail };
}

async function registerUser(req, res) {
    const { fullName, email, password } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ message: 'Full name is required' });
    }
    const { error, normalizedEmail } = validateCredentials(email, password, true);
    if (error) return res.status(400).json({ message: error });

    const isUserAlreadyExists = await userModel.findOne({ email: normalizedEmail });
    if (isUserAlreadyExists) {
        return res.status(400).json({ message: 'Unable to register with this email' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await userModel.create({
        fullName: fullName.trim(),
        email: normalizedEmail,
        password: hashedPassword
    });

    const token = signSessionToken(user._id, 'user');
    res.cookie('token', token, getCookieOptions());

    res.status(201).json({
        message: 'User registered successfully',
        role: 'user',
        user: {
            _id: user._id,
            email: user.email,
            fullName: user.fullName
        }
    });
}

async function loginUser(req, res) {
    const { email, password } = req.body || {};
    const { error, normalizedEmail } = validateCredentials(email, password);
    if (error) return res.status(400).json({ message: 'Invalid email or password' });

    const user = await userModel.findOne({ email: normalizedEmail });
    if (!user || !user.password) {
        return res.status(400).json({ message: 'Invalid email or password' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        return res.status(400).json({ message: 'Invalid email or password' });
    }

    const token = signSessionToken(user._id, 'user');
    res.cookie('token', token, getCookieOptions());

    res.status(200).json({
        message: 'User logged in successfully',
        role: 'user',
        user: {
            _id: user._id,
            email: user.email,
            fullName: user.fullName
        }
    });
}

function logoutUser(req, res) {
    res.clearCookie('token', getCookieOptions());
    res.status(200).json({ message: 'Logged out successfully' });
}

async function registerFoodPartner(req, res) {
    const { name, email, password, phone, address, contactName } = req.body || {};
    if (!name?.trim() || !contactName?.trim() || !phone?.trim() || !address?.trim()) {
        return res.status(400).json({ message: 'Business name, contact name, phone, and address are required' });
    }
    const { error, normalizedEmail } = validateCredentials(email, password, true);
    if (error) return res.status(400).json({ message: error });

    const isAccountAlreadyExists = await foodPartnerModel.findOne({ email: normalizedEmail });
    if (isAccountAlreadyExists) {
        return res.status(400).json({ message: 'Unable to register with this email' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const foodPartner = await foodPartnerModel.create({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        phone: phone.trim(),
        address: address.trim(),
        contactName: contactName.trim()
    });

    const token = signSessionToken(foodPartner._id, 'food-partner');
    res.cookie('token', token, getCookieOptions());

    res.status(201).json({
        message: 'Food partner registered successfully',
        role: 'food-partner',
        foodPartner: {
            _id: foodPartner._id,
            email: foodPartner.email,
            name: foodPartner.name,
            address: foodPartner.address,
            contactName: foodPartner.contactName,
            phone: foodPartner.phone
        }
    });
}

async function loginFoodPartner(req, res) {
    const { email, password } = req.body || {};
    const { error, normalizedEmail } = validateCredentials(email, password);
    if (error) return res.status(400).json({ message: 'Invalid email or password' });

    const foodPartner = await foodPartnerModel.findOne({ email: normalizedEmail });
    if (!foodPartner) {
        return res.status(400).json({ message: 'Invalid email or password' });
    }

    const isPasswordValid = await bcrypt.compare(password, foodPartner.password);
    if (!isPasswordValid) {
        return res.status(400).json({ message: 'Invalid email or password' });
    }

    const token = signSessionToken(foodPartner._id, 'food-partner');
    res.cookie('token', token, getCookieOptions());

    res.status(200).json({
        message: 'Food partner logged in successfully',
        role: 'food-partner',
        foodPartner: {
            _id: foodPartner._id,
            email: foodPartner.email,
            name: foodPartner.name,
            address: foodPartner.address,
            contactName: foodPartner.contactName,
            phone: foodPartner.phone
        }
    });
}

function logoutFoodPartner(req, res) {
    res.clearCookie('token', getCookieOptions());
    res.status(200).json({ message: 'Food partner logged out successfully' });
}

async function getCurrentSession(req, res) {
    const token = req.cookies?.token;
    if (!token) {
        return res.status(401).json({ message: 'Not authenticated' });
    }

    try {
        const resolved = await resolveActorFromToken(token);
        if (!resolved) {
            return res.status(401).json({ message: 'Session expired' });
        }
        return res.status(200).json({
            role: resolved.role,
            actor: {
                _id: resolved.actor._id,
                name: resolved.actor.name,
                fullName: resolved.actor.fullName,
                email: resolved.actor.email
            }
        });
    } catch (err) {
        if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Invalid session' });
        }
        throw err;
    }
}

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    registerFoodPartner,
    loginFoodPartner,
    logoutFoodPartner,
    getCurrentSession
};
