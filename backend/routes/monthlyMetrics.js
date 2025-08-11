const express = require('express');
const router = express.Router();
const { getMonthlyMetrics } = require('../controllers/monthlyMetricsController');

// GET /api/metrics/:product/monthly
router.get('/:product/monthly', getMonthlyMetrics);

module.exports = router; 