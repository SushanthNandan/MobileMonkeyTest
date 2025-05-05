const express = require('express');
const router = express.Router();
const { startMonkey, stopMonkey, getMonkeyStatus, listDevices } = require('../controllers/monkeyController');

// Routes for monkey operations
router.post('/start', startMonkey);
router.post('/stop', stopMonkey);
router.get('/status', getMonkeyStatus);
router.get('/devices', listDevices);

module.exports = router; 