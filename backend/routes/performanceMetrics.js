const express = require('express');
const router = express.Router();
const { calculatePerformanceMetrics, getPerformanceMetrics, debugRunData } = require('../controllers/performanceMetricsController');

// Calculate and store performance metrics for a run
router.post('/calculate/:runId', calculatePerformanceMetrics);

// Get performance metrics for a run
router.get('/:runId', getPerformanceMetrics);

// Debug endpoint to check run data
router.get('/debug/:runId', debugRunData);

module.exports = router; 