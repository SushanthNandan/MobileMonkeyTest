const express = require('express');
const router = express.Router();
const { getAppConfigs } = require('../controllers/configController');

// Get product from environment variable
const PRODUCT = process.env.PRODUCT || null;

// Product-specific middleware for config routes
const productFilterMiddleware = (req, res, next) => {
    if (PRODUCT) {
        //console.log(`[ConfigRoutes] Setting product filter: ${PRODUCT}`);
        req.query.product = PRODUCT;
        //console.log(`[ConfigRoutes] Updated query:`, req.query);
    }else{
        console.log(`[ConfigRoutes] No product filter`);
    }
    next();
};

// Routes for configuration
router.get('/apps', productFilterMiddleware, getAppConfigs);

module.exports = router;