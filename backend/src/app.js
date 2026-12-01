const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const foodRoutes = require('./routes/food.routes');
const foodPartnerRoutes = require('./routes/food-partner.routes');
const catalogRoutes = require('./routes/catalog.routes');
const orderRoutes = require('./routes/order.routes');

const app = express();
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({
    origin: clientOrigin,
    credentials: true
}));
app.use(cookieParser());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({
        name: 'Craveo API',
        status: 'ok',
        message: 'Discover your next favorite bite.'
    });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/food-partner', foodPartnerRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/orders', orderRoutes);

app.use((req, res) => {
    res.status(404).json({ message: 'API route not found' });
});

// Global error handler so malformed IDs, Multer errors, and unexpected failures return clean JSON.
app.use((err, req, res, next) => {
    void next;
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File exceeds the 100MB upload limit' });
    }
    if (err.name === 'CastError') {
        return res.status(400).json({ message: 'Invalid identifier format' });
    }
    if (err.name === 'ValidationError') {
        return res.status(400).json({ message: err.message });
    }
    const status = err.statusCode || err.status || 500;
    return res.status(status).json({
        message: status >= 500 ? 'Internal server error' : err.message
    });
});

module.exports = app;
