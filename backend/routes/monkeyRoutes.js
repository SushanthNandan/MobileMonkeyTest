const express = require('express');
const router = express.Router();
const { startMonkey, stopMonkey, getMonkeyStatus, listDevices } = require('../controllers/monkeyController');

// Get product from environment variable
const PRODUCT = process.env.PRODUCT || null;

// Product-specific middleware for monkey routes
const productFilterMiddleware = (req, res, next) => {
    if (PRODUCT) {
        //console.log(`[MonkeyRoutes] Setting product filter: ${PRODUCT}`);
        req.query.product = PRODUCT;
        //console.log(`[MonkeyRoutes] Updated query:`, req.query);
    }else{
        console.log(`[MonkeyRoutes] No product filter`);
    }
    next();
};

// Routes for monkey operations
router.post('/start', startMonkey);
router.post('/stop', stopMonkey);
router.get('/status', getMonkeyStatus);
router.get('/devices', productFilterMiddleware, listDevices);

module.exports = router; 