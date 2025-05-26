const fs = require('fs');
const path = require('path');

/**
 * Load the configuration for a specific product
 * @param {string} product - Product name (rummycircle or my11circle)
 * @returns {Object} Product configuration
 */
function loadProductConfig(product) {
  const configPath = path.join(__dirname, '../config/products', `${product}.json`);
  
  //console.log(`[ProductConfigLoader] Looking for product config at: ${configPath}  product : ${product}`);
  
  try {
    if (!fs.existsSync(configPath)) {
      console.error(`[ProductConfigLoader] Product config file not found: ${configPath}`);
      return {
        name: product,
        allowedApps: [],
        allowedDevices: [],
        description: `Default configuration for ${product}`
      };
    }
    
    //console.log(`[ProductConfigLoader] Found product config for ${product}`);
    const configFile = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(configFile);
   // console.log(`[ProductConfigLoader] Loaded config: ${JSON.stringify(config)}`);
    return config;
  } catch (error) {
    console.error(`[ProductConfigLoader] Error loading product config for ${product}:`, error);
    return {
      name: product,
      allowedApps: [],
      allowedDevices: [],
      description: `Default configuration for ${product}`
    };
  }
}

module.exports = {
  loadProductConfig
}; 