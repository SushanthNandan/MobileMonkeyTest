const fs = require('fs');
const path = require('path');
const { loadProductConfig } = require('../src/modules/productConfigLoader');

// Get all app configurations, optionally filtered by product
const getAppConfigs = (req, res) => {
  try {
    const configPath = path.join(__dirname, '../src/config/apps');
    
    // Debug the raw request object
    //console.log(`[ConfigController] Raw req.query keys:`, Object.keys(req.query));
    //console.log(`[ConfigController] Raw req.query values:`, Object.values(req.query));
    
    // Access the product property directly from the environment variable
    const product = process.env.PRODUCT || req.query.product;
    
    //console.log(`[ConfigController] Getting app configs, product filter: ${product || 'none'}`);
    //console.log(`[ConfigController] Request query object:`, req.query);
    //console.log(`[ConfigController] Apps config path: ${configPath}`);
    
    // Check if the directory exists
    if (!fs.existsSync(configPath)) {
      console.error(`[ConfigController] Apps config directory not found: ${configPath}`);
      return res.status(500).json({
        success: false,
        message: 'Apps config directory not found'
      });
    }
    
    // Read all configuration files
    const files = fs.readdirSync(configPath);
    //console.log(`[ConfigController] Found app config files: ${files.join(', ')}`);
    
    const configs = {};
    
    files.forEach(file => {
      if (file.endsWith('.json')) {
        const appName = path.basename(file, '.json');
        const configFile = fs.readFileSync(path.join(configPath, file), 'utf8');
        configs[appName] = JSON.parse(configFile);
      }
    });
    
    //console.log(`[ConfigController] All apps available: ${Object.keys(configs).join(', ')}`);
    
    // If product is specified, filter by allowed apps for that product
    if (product) {
      //console.log(`[ConfigController] Loading product config for: ${product}`);
      const productConfig = loadProductConfig(product);
      //console.log(`[ConfigController] Product config: ${JSON.stringify(productConfig)}`);
      
      if (productConfig.allowedApps && productConfig.allowedApps.length > 0) {
        //console.log(`[ConfigController] Allowed apps for ${product}: ${productConfig.allowedApps.join(', ')}`);
        
        const filteredConfigs = {};
        
        productConfig.allowedApps.forEach(appName => {
          if (configs[appName]) {
            //console.log(`[ConfigController] Including app: ${appName}`);
            filteredConfigs[appName] = configs[appName];
          } else {
            //console.log(`[ConfigController] App not found: ${appName}`);
          }
        });
        
        //console.log(`[ConfigController] Filtered apps: ${Object.keys(filteredConfigs).join(', ')}`);
        
        return res.json({
          success: true,
          configs: filteredConfigs,
          product: productConfig.name
        });
      } else {
        console.log(`[ConfigController] No allowed apps configured for ${product}`);
        
        // Alternative filtering: filter by product field in app config
        console.log(`[ConfigController] Trying alternative filtering by product field`);
        const productFilteredConfigs = {};
        
        Object.keys(configs).forEach(appName => {
          if (configs[appName].product === product) {
            console.log(`[ConfigController] App ${appName} matches product ${product}`);
            productFilteredConfigs[appName] = configs[appName];
          }
        });
        
        if (Object.keys(productFilteredConfigs).length > 0) {
          console.log(`[ConfigController] Found ${Object.keys(productFilteredConfigs).length} apps with product field matching ${product}`);
          return res.json({
            success: true,
            configs: productFilteredConfigs,
            product: product
          });
        }
        
        console.log(`[ConfigController] No apps found with product field matching ${product}`);
      }
    }
    
    // Return all configs if no filtering is applied
    console.log(`[ConfigController] Returning all apps (no filtering applied)`);
    res.json({
      success: true,
      configs
    });
  } catch (error) {
    console.error('[ConfigController] Error loading app configurations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load app configurations',
      error: error.message
    });
  }
};

module.exports = {
  getAppConfigs
}; 