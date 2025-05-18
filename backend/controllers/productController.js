const fs = require('fs');
const path = require('path');
const { loadProductConfig } = require('../src/modules/productConfigLoader');

// Get product configuration 
const getProductConfig = (req, res) => {
  try {
    const { product } = req.params;
    
    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product parameter is required'
      });
    }
    
    const productConfig = loadProductConfig(product);
    
    res.json({
      success: true,
      product: product,
      config: productConfig
    });
  } catch (error) {
    console.error(`Error getting product config for ${req.params.product}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get product configuration',
      error: error.message
    });
  }
};

// Update product configuration
const updateProductConfig = (req, res) => {
  try {
    const { product } = req.params;
    const { allowedApps, allowedDevices, name, description } = req.body;
    
    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product parameter is required'
      });
    }
    
    // Validate required fields
    if (!allowedApps || !allowedDevices || !Array.isArray(allowedApps) || !Array.isArray(allowedDevices)) {
      return res.status(400).json({
        success: false,
        message: 'allowedApps and allowedDevices must be arrays'
      });
    }
    
    // Create config directory if it doesn't exist
    const configDir = path.join(process.cwd(), 'config', 'products');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    // Create or update config file
    const configPath = path.join(configDir, `${product}.json`);
    const config = {
      name: name || product.charAt(0).toUpperCase() + product.slice(1),
      allowedApps,
      allowedDevices,
      description: description || `${product} dashboard configuration`
    };
    
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    
    res.json({
      success: true,
      message: `Configuration for ${product} updated successfully`,
      config
    });
  } catch (error) {
    console.error(`Error updating product config for ${req.params.product}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to update product configuration',
      error: error.message
    });
  }
};

// Get all products
const getAllProducts = (req, res) => {
  try {
    const configDir = path.join(process.cwd(), 'config', 'products');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
      return res.json({
        success: true,
        products: []
      });
    }
    
    // Read all config files
    const files = fs.readdirSync(configDir);
    const products = [];
    
    files.forEach(file => {
      if (file.endsWith('.json')) {
        const productName = path.basename(file, '.json');
        const productConfig = loadProductConfig(productName);
        products.push({
          id: productName,
          name: productConfig.name || productName,
          allowedApps: productConfig.allowedApps || [],
          allowedDevices: productConfig.allowedDevices || [],
          description: productConfig.description || ''
        });
      }
    });
    
    res.json({
      success: true,
      products
    });
  } catch (error) {
    console.error('Error getting all products:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get products',
      error: error.message
    });
  }
};

// Get monkey configuration for a product
const getMonkeyConfig = (req, res) => {
  try {
    const { product } = req.params;
    
    // Load the monkey configuration
    const monkeyConfigPath = path.join(process.cwd(), 'src', 'config', 'monkey_config.json');
    
    if (!fs.existsSync(monkeyConfigPath)) {
      return res.status(404).json({
        success: false,
        message: 'Monkey configuration file not found'
      });
    }
    
    const monkeyConfig = JSON.parse(fs.readFileSync(monkeyConfigPath, 'utf8'));
    
    // Return the product-specific config or default if not found
    const config = monkeyConfig[product] || monkeyConfig.default;
    
    res.json({
      success: true,
      product,
      config
    });
  } catch (error) {
    console.error(`Error getting monkey config for ${req.params.product}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to get monkey configuration',
      error: error.message
    });
  }
};

// Update monkey configuration for a product
const updateMonkeyConfig = (req, res) => {
  try {
    const { product } = req.params;
    const config = req.body;
    
    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product parameter is required'
      });
    }
    
    // Validate config object
    if (!config || typeof config !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Config must be a valid object'
      });
    }
    
    // Load the current monkey configuration
    const monkeyConfigPath = path.join(process.cwd(), 'src', 'config', 'monkey_config.json');
    
    let monkeyConfig = {};
    if (fs.existsSync(monkeyConfigPath)) {
      monkeyConfig = JSON.parse(fs.readFileSync(monkeyConfigPath, 'utf8'));
    } else {
      // Make sure config has default if file doesn't exist
      monkeyConfig = { default: {} };
    }
    
    // Update the product-specific config
    monkeyConfig[product] = config;
    
    // Write back to file
    fs.writeFileSync(monkeyConfigPath, JSON.stringify(monkeyConfig, null, 2), 'utf8');
    
    res.json({
      success: true,
      message: `Monkey configuration for ${product} updated successfully`,
      config
    });
  } catch (error) {
    console.error(`Error updating monkey config for ${req.params.product}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to update monkey configuration',
      error: error.message
    });
  }
};

module.exports = {
  getProductConfig,
  updateProductConfig,
  getAllProducts,
  getMonkeyConfig,
  updateMonkeyConfig
}; 