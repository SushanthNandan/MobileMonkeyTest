const express = require('express');
const router = express.Router();
const { 
  getProductConfig, 
  updateProductConfig, 
  getAllProducts,
  getMonkeyConfig,
  updateMonkeyConfig
} = require('../controllers/productController');

// Get all products
router.get('/', getAllProducts);

// Get a specific product configuration
router.get('/:product', getProductConfig);

// Update product configuration
router.put('/:product', updateProductConfig);

// Get monkey configuration for a product
router.get('/:product/monkey-config', getMonkeyConfig);

// Update monkey configuration for a product
router.put('/:product/monkey-config', updateMonkeyConfig);

module.exports = router; 