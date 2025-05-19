const express = require('express');
const router = express.Router();
const { 
  getProductConfig, 
  updateProductConfig, 
  getAllProducts
} = require('../controllers/productController');

// Get all products
router.get('/', getAllProducts);

// Get a specific product configuration
router.get('/:product', getProductConfig);

// Update product configuration
router.put('/:product', updateProductConfig);


module.exports = router; 