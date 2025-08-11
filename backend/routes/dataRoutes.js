const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const Run = require('../models/run');
const Screenshot = require('../models/Screenshot');
const PermanentRun = require('../models/PermanentRun');
const { summarizeAppFromFile, getLatestLogFile } = require('../ai-summary');
const { updateTestStatus, getTestStatus, getAllTestStatuses } = require('../controllers/testStatusController');
const { cleanupOldData } = require('../cron/cleanupJob');

// Add shared link functionality
const crypto = require('crypto');

// Clean up expired share links every hour
setInterval(() => {
    if (global.sharedLinks) {
        const now = new Date();
        for (const [token, data] of global.sharedLinks.entries()) {
            if (now > data.expiresAt) {
                global.sharedLinks.delete(token);
                console.log(`Cleaned up expired share token: ${token}`);
            }
        }
    }
}, 60 * 60 * 1000); // Run every hour

const multer = require('multer');
const extract = require('extract-zip');

// Configure multer for ZIP file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(process.cwd(), 'temp', 'uploads');
        // Ensure the directory exists
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/zip' || file.originalname.endsWith('.zip')) {
            cb(null, true);
        } else {
            cb(new Error('Only ZIP files are allowed'));
        }
    },
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    }
});

// Add endpoint for uploading and processing ZIP files
router.post('/analysis/upload-zip', upload.single('zipFile'), async (req, res) => {
    try {
        if (!req.file) {
            console.error('No file uploaded');
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }

        console.log('File uploaded successfully:', req.file);
        const zipFile = req.file;
        const sessionId = Date.now().toString(); // Use timestamp as session ID
        
        // Create temp extract directory for initial extraction
        const tempExtractPath = path.join(process.cwd(), 'temp', 'extracts', sessionId);
        fs.mkdirSync(tempExtractPath, { recursive: true });
        console.log('Created temp extract directory:', tempExtractPath);

        try {
            // Extract the ZIP file to temp location first
            await extract(zipFile.path, { dir: tempExtractPath });
            console.log('ZIP file extracted successfully to temp location');

            // Set up final paths for screenshots and logs
            const screenshotsPath = path.join(process.cwd(), 'frontend/public/images', sessionId);
            const logsPath = path.join(process.cwd(), 'logs', sessionId);

            // Create directories
            fs.mkdirSync(screenshotsPath, { recursive: true });
            fs.mkdirSync(logsPath, { recursive: true });

            // Move screenshots to frontend/public/images
            const tempScreenshotsPath = path.join(tempExtractPath, 'screenshots');
            if (fs.existsSync(tempScreenshotsPath)) {
                fs.cpSync(tempScreenshotsPath, screenshotsPath, { recursive: true });
                console.log('Screenshots moved to frontend public directory');
            }

            // Move logs and other data to logs directory
            const tempMongoDataPath = path.join(tempExtractPath, 'mongo_data');
            if (fs.existsSync(tempMongoDataPath)) {
                fs.cpSync(tempMongoDataPath, path.join(logsPath, 'mongo_data'), { recursive: true });
                console.log('Mongo data moved to logs directory');
            }

            // Read the mongo_data/all_data.json file from its new location
            const dataPath = path.join(logsPath, 'mongo_data', 'all_data.json');
            console.log('Looking for data file at:', dataPath);

            if (!fs.existsSync(dataPath)) {
                throw new Error(`Data file not found at ${dataPath}`);
            }

            const fileContent = fs.readFileSync(dataPath, 'utf8');
            console.log('Read data file successfully');

            let allData;
            try {
                allData = JSON.parse(fileContent);
                console.log('Parsed JSON data successfully');
            } catch (parseError) {
                console.error('Error parsing JSON:', parseError);
                throw new Error('Invalid JSON format in data file');
            }

            if (!allData.runs || !Array.isArray(allData.runs)) {
                throw new Error('Invalid data format: missing runs array');
            }

            // Update screenshot paths and ensure consistent ordering
            if (allData.runs) {
                // Sort runs by timestamp in ascending order (oldest to newest)
                allData.runs = allData.runs
                    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
                    .map(run => ({
                        ...run,
                        screenshotPath: `images/${sessionId}/${path.basename(run.screenshotPath)}`
                    }));
            }

            // Clean up temporary files
            fs.unlinkSync(zipFile.path);
            fs.rmSync(tempExtractPath, { recursive: true });
            console.log('Cleaned up temporary files');

            // Set up a cleanup timeout (e.g., 1 hour)
            setTimeout(() => {
                try {
                    if (fs.existsSync(screenshotsPath)) {
                        fs.rmSync(screenshotsPath, { recursive: true });
                    }
                    if (fs.existsSync(logsPath)) {
                        fs.rmSync(logsPath, { recursive: true });
                    }
                    console.log(`Cleaned up session files for ${sessionId}`);
                } catch (cleanupError) {
                    console.error('Error during delayed cleanup:', cleanupError);
                }
            }, 3600000); // 1 hour in milliseconds

            res.json({
                success: true,
                sessionId,
                runId: allData.runs[0]?.runId || 'Unknown Run',
                runData: allData.runs || [],
                startTimes: allData.startTimes || { coldStartTime: {}, warmStartTime: {} },
                exceptions: allData.exceptions || []
            });
        } catch (processingError) {
            // Clean up on processing error
            try {
                if (fs.existsSync(zipFile.path)) {
                    fs.unlinkSync(zipFile.path);
                }
                if (fs.existsSync(tempExtractPath)) {
                    fs.rmSync(tempExtractPath, { recursive: true });
                }
            } catch (cleanupError) {
                console.error('Error during error cleanup:', cleanupError);
            }
            throw processingError;
        }
    } catch (error) {
        console.error('Error processing ZIP file:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to process ZIP file',
            details: error.message
        });
    }
});

// Test Status routes
router.post('/test-status', updateTestStatus);
router.get('/test-status/:runId', getTestStatus);
router.get('/test-statuses', getAllTestStatuses);

// Add test endpoint for cleanup job
router.post('/test-cleanup', async (req, res) => {
    try {
        const { daysToKeep = 1 } = req.body;
        console.log(`Manually triggering cleanup for data older than ${daysToKeep} days`);
        
        // Run the cleanup with specified days (default 1 for testing)
        await cleanupOldData(daysToKeep);
        
        res.json({ success: true, message: 'Cleanup job completed successfully' });
    } catch (error) {
        console.error('Error running manual cleanup:', error);
        res.status(500).json({ success: false, error: 'Cleanup job failed' });
    }
});

router.get('/runs', async (req, res) => {
    const { runId, product } = req.query; // Get both runId and product from query parameters
    
    try {
        let query = {};
        if (runId) {
            query.runId = runId;
        }
        if (product) {
            query.product = product.toLowerCase(); // Convert product to lowercase
        }
        
        //console.log('Fetching runs with query:', query);
        const runs = await Run.find(query).sort({ timestamp: -1 }); // Sort by timestamp descending
        res.json(runs);
    } catch (err) {
        console.error('Error fetching runs:', err);
        res.status(500).send({ error: 'Failed to fetch runs' });
    }
});

router.post('/runs', async (req, res) => {
    try {
        console.log('Received data:', req.body);
        
        // Get product from query parameter or environment variable and convert to lowercase
        const product = (req.query.product || process.env.PRODUCT || '').toLowerCase();
        if (!product) {
            return res.status(400).send({ error: 'Product is required' });
        }
        
        const runData = {
            ...req.body,
            product,
            screenshotPath: `images/dynamic_path/${path.basename(req.body.screenshotPath)}`
        };
        
        console.log('Saving run with product:', product);
        const run = new Run(runData);
        await run.save();
        res.status(201).send(run);
    } catch (err) {
        console.error('Error saving data:', err);
        res.status(500).send({ error: 'Failed to save data' });
    }
});

// Get screenshots for a run
router.get('/screenshots/:runId', async (req, res) => {
    const product = (req.query.product || process.env.PRODUCT || '').toLowerCase();
    const query = { runId: req.params.runId };
    if (product) {
        query.product = product;
    }
    const screenshots = await Screenshot.find(query).sort({ timestamp: -1 }); // Sort by timestamp descending
    res.json(screenshots);
});

// AI Summary Endpoint
router.get('/ai-summary', async (req, res) => {
    const { runId } = req.query; // Get runId from query parameters
    try {
        console.log(`🗂  log file: ${runId}`);
        const logDir = `logs/${runId}`;
        const latestLog = getLatestLogFile(logDir); // Get the latest log file
        console.log(`🗂 Using latest log file: ${latestLog}`);
        const summary = await summarizeAppFromFile(latestLog); // Generate the AI summary
        res.json({ success: true, summary });
       
    } catch (error) {
        console.error('Error generating AI summary:', error);
        res.status(500).json({ success: false, error: 'Failed to generate AI summary' });
    }
});

router.get('/directories', async (req, res) => {
    const { product } = req.query;
    const parentDirectory = path.resolve(process.cwd());
    const imagesPath = path.join(parentDirectory, 'frontend/public/images');
    
    try {
        // Get all directories and filter only those starting with "monkey_run"
        const allDirectories = fs.readdirSync(imagesPath, { withFileTypes: true })
            .filter((dirent) => dirent.isDirectory())
            .map((dirent) => dirent.name)
            .filter((dirName) => dirName.startsWith('monkey_run'));
            
        // Get all permanent runs
        const permanentRuns = await PermanentRun.find({}).lean();
        const permanentRunsMap = permanentRuns.reduce((acc, run) => {
            acc[run.runId] = run;
            return acc;
        }, {});

        // If no product specified, return all monkey_run directories with permanent info
        if (!product) {
            const directoriesWithInfo = allDirectories.map(dir => ({
                runId: dir,
                isPermanent: !!permanentRunsMap[dir],
                permanentInfo: permanentRunsMap[dir] || null
            }));
            return res.json(directoriesWithInfo);
        }
        
        // If product is specified, filter directories by checking run data
        const productDirs = [];
        for (const dir of allDirectories) {
            try {
                // Check if there's a corresponding run in the database
                const run = await Run.findOne({ 
                    runId: dir, 
                    product: product.toLowerCase() 
                });
                
                if (run) {
                    productDirs.push({
                        runId: dir,
                        isPermanent: !!permanentRunsMap[dir],
                        permanentInfo: permanentRunsMap[dir] || null
                    });
                }
            } catch (err) {
                console.error(`Error checking run data for directory ${dir}:`, err);
                // Continue checking other directories even if one fails
            }
        }
        
        res.json(productDirs);
    } catch (err) {
        console.error('Error fetching directories:', err);
        res.status(500).send({ error: 'Failed to fetch directories' });
    }
});


// API to update product-specific configurations
router.post('/update-config', async (req, res) => {
    const product = (req.body.product || '').toLowerCase();
    const { configType, newConfig, appName } = req.body;

    try {
        // Validate input
        if (!product || !configType || !newConfig) {
            return res.status(400).json({ success: false, error: 'Product, configType, and newConfig are required.' });
        }

        // Special handling for app_config
        if (configType === 'app_config') {
            // Correct absolute path based on how PM2 runs the backend
            const appConfigsDir = path.resolve(process.cwd(), 'backend/src/config/apps');
            console.log(`🗂 App configs directory path: ${appConfigsDir}`);
            
            if (!fs.existsSync(appConfigsDir)) {
                console.error(`App configs directory not found at: ${appConfigsDir}`);
                return res.status(404).json({ success: false, error: 'App configs directory not found.' });
            }

            // If appName is provided, try to update that specific app config
            if (appName) {
                const appConfigPath = path.join(appConfigsDir, `${appName}.json`);
                if (fs.existsSync(appConfigPath)) {
                    // Ensure the product field is set
                    newConfig.product = product;
                    
                    // Write the updated config to the file
                    fs.writeFileSync(appConfigPath, JSON.stringify(newConfig, null, 4), 'utf8');
                    
                    return res.json({ 
                        success: true, 
                        message: `App configuration for ${appName} updated successfully.`
                    });
                }
            }
            
            // Fallback to original logic if no appName provided or file not found
            
            // Check if the config has a name that matches an existing file
            let targetFilePath = '';
            let existingConfigFile = '';
            
            if (newConfig.name) {
                // Try to find an existing file with this app's name pattern
                const appNameFromConfig = Object.keys(newConfig).includes('name') ? 
                    newConfig.name.toLowerCase().replace(/[^a-z0-9-]/g, '-') : 
                    `${product}-app`;
                
                // Handle hyphenated app names (e.g. "my11circle-prod")
                const possibleFileNames = [
                    `${appNameFromConfig}.json`,
                    `${product}-${appNameFromConfig.split('-')[0]}.json`,
                    `${appNameFromConfig.split('-')[0]}-${product}.json`
                ];
                
                // Filter for existing files that match our patterns
                const existingFiles = fs.readdirSync(appConfigsDir);
                for (const fileName of possibleFileNames) {
                    if (existingFiles.includes(fileName)) {
                        existingConfigFile = fileName;
                        break;
                    }
                }
                
                // If we found a matching file, use it; otherwise, create a new file name
                if (existingConfigFile) {
                    targetFilePath = path.join(appConfigsDir, existingConfigFile);
                } else {
                    // Create a standardized file name based on product and app type
                    targetFilePath = path.join(appConfigsDir, `${appNameFromConfig}.json`);
                }
            } else {
                return res.status(400).json({ success: false, error: 'App configuration must include a name.' });
            }
            
            console.log(`🗂 Target app config file: ${targetFilePath}`);
            
            // Ensure the product field is set
            newConfig.product = product;
            
            // Write the updated config to the file
            fs.writeFileSync(targetFilePath, JSON.stringify(newConfig, null, 4), 'utf8');
            
            return res.json({ 
                success: true, 
                message: `App configuration for ${product} updated successfully.`,
                file: path.basename(targetFilePath)
            });
        }

        // Determine the config file to update
         let configFilePath = path.resolve(process.cwd(), `backend/src/config/${configType}.json`); // Use process.cwd() instead of __dirname
         console.log(`🗂 Config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: `Config file ${configType}.json not found.` });
        }

        // Read the existing config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the specific product's configuration
        configData[product] = {
            ...configData[product], // Preserve existing keys for the product
            ...newConfig // Override with new keys
        };

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(configData, null, 4), 'utf8');

        res.json({ success: true, message: `Configuration for ${product} updated successfully.` });
    } catch (error) {
        console.error('Error updating configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update configuration.' });
    }
});

router.post('/update-crash-config', async (req, res) => {
    const { product, newConfig } = req.body; // Extract product and newConfig from the request body

    try {
        // Validate input
        if (!product || !newConfig || !Array.isArray(newConfig)) {
            return res.status(400).json({ success: false, error: 'Product and newConfig (as an array) are required.' });
        }

        // Path to crash.json
        const configFilePath = path.resolve(process.cwd(), 'backend/src/config/crash.json');
        console.log(`🗂 Crash config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Crash config file not found.' });
        }

        // Read the existing crash config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the specific product's configuration as an array
        configData[product] = newConfig;

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(configData, null, 4), 'utf8');

        res.json({ success: true, message: `Crash configuration for ${product} updated successfully.` });
    } catch (error) {
        console.error('Error updating crash configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update crash configuration.' });
    }
});


// Endpoint to update monkey configuration
router.post('/update-monkey-config', async (req, res) => {
    const { newConfig } = req.body; // Extract newConfig from the request body

    try {
        // Validate input
        if (!newConfig || typeof newConfig !== 'object') {
            return res.status(400).json({ success: false, error: 'newConfig (as an object) is required.' });
        }

        // Path to monkey_config.json
        const configFilePath = path.resolve(process.cwd(), 'backend/src/config/monkey_config.json');
        console.log(`🗂 Monkey config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Monkey config file not found.' });
        }

        // Read the existing monkey config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the global configuration
        const updatedConfig = {
            ...configData, // Preserve existing keys
            ...newConfig // Override with new keys
        };

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(updatedConfig, null, 4), 'utf8');

        res.json({ success: true, message: 'Monkey configuration updated successfully.' });
    } catch (error) {
        console.error('Error updating monkey configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update monkey configuration.' });
    }
});

// Endpoint to get app configurations from individual app config files
router.get('/app-config', (req, res) => {
    try {
        // Path to app configs directory
        const configsDir = path.resolve(process.cwd(), 'backend/src/config/apps');
        
        console.log(`🗂 App configs directory path: ${configsDir}`);

        if (!fs.existsSync(configsDir)) {
            console.error(`App configs directory not found at: ${configsDir}`);
            return res.status(404).json({ success: false, error: 'App configs directory not found.' });
        }

        // Read all app config files
        const appConfigs = {};
        
        const files = fs.readdirSync(configsDir);
        files.forEach(file => {
            if (file.endsWith('.json')) {
                const appName = path.basename(file, '.json');
                const configFile = fs.readFileSync(path.join(configsDir, file), 'utf8');
                appConfigs[appName] = JSON.parse(configFile);
            }
        });
        
        // Return the configurations
        res.json({ success: true, appConfigs });
    } catch (error) {
        console.error('Error fetching app configurations:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch app configurations.' });
    }
});

// Endpoint to get specific configuration
router.get('/get-config', (req, res) => {
    try {
        const product = (req.query.product || '').toLowerCase();
        const { configType, appName } = req.query;
        
        if (!product || !configType) {
            return res.status(400).json({ success: false, error: 'Product and configType are required.' });
        }
        
        // Special handling for app_config
        if (configType === 'app_config') {
            // Correct absolute path based on how PM2 runs the backend
            const appConfigsDir = path.resolve(process.cwd(), 'backend/src/config/apps');
            console.log(`🗂 App configs directory path: ${appConfigsDir}`);
            
            if (!fs.existsSync(appConfigsDir)) {
                console.error(`App configs directory not found at: ${appConfigsDir}`);
                return res.status(404).json({ success: false, error: 'App configs directory not found.' });
            }
            
            try {
                const appConfigFiles = fs.readdirSync(appConfigsDir).filter(file => file.endsWith('.json'));
                console.log(`Found app config files: ${appConfigFiles.join(', ')}`);
                
                // Filter app configs for this product
                const productConfigs = {};
                
                for (const file of appConfigFiles) {
                    const filePath = path.join(appConfigsDir, file);
                    try {
                        const configData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                        
                        // Check if this config belongs to the requested product
                        if (configData.product && configData.product.toLowerCase() === product) {
                            const configAppName = path.basename(file, '.json');
                            productConfigs[configAppName] = configData;
                            console.log(`Found matching config: ${configAppName}`);
                        }
                    } catch (err) {
                        console.error(`Error parsing config file ${file}:`, err);
                        // Continue processing other files
                    }
                }
                
                // If appName is provided, try to return that specific app config
                if (appName && productConfigs[appName]) {
                    console.log(`Using specifically requested app: ${appName}`);
                    return res.json({ success: true, config: productConfigs[appName] });
                }
                
                // Otherwise return the first product-specific app config or empty object if none found
                const appNames = Object.keys(productConfigs);
                console.log(`Found ${appNames.length} configs for product ${product}`);
                const productConfig = appNames.length > 0 ? productConfigs[appNames[0]] : {};
                
                return res.json({ success: true, config: productConfig });
            } catch (error) {
                console.error(`Error processing app configs: ${error.message}`);
                return res.status(500).json({ 
                    success: false, 
                    error: `Error processing app configs: ${error.message}`
                });
            }
        }
        
        // For other config types, use the original logic
        const configFilePath = path.resolve(process.cwd(), `backend/src/config/${configType}.json`);
        
        console.log(`🗂 Config file path: ${configFilePath}`);
        
        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: `Config file ${configType}.json not found.` });
        }
        
        // Read the config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        // If appName is provided, try to get that specific app config first
        if (appName && configData[appName]) {
            console.log(`Using configuration for specific app: ${appName}`);
            return res.json({ success: true, config: configData[appName] });
        }
        
        // Then try product if no appName match
        if (configData[product]) {
            console.log(`Using configuration for product: ${product}`);
            return res.json({ success: true, config: configData[product] });
        }
        
        // Look for any configs that might be related to this product
        // This handles cases like product="my11circle" but configs are stored as "my11circle-prod"
        const relatedConfigs = Object.keys(configData).filter(key => key.startsWith(`${product}-`));
        if (relatedConfigs.length > 0) {
            console.log(`Using related configuration: ${relatedConfigs[0]}`);
            return res.json({ success: true, config: configData[relatedConfigs[0]] });
        }
        
        // Return empty object if no matching configuration found
        console.log(`No matching configuration found for product: ${product}, appName: ${appName}`);
        res.json({ success: true, config: {} });
    } catch (error) {
        console.error(`Error fetching ${req.query.configType} configuration:`, error);
        res.status(500).json({ success: false, error: `Failed to fetch ${req.query.configType} configuration.` });
    }
});

// Endpoint to get crash configuration
router.get('/get-crash-config', (req, res) => {
    try {
        const product = (req.query.product || '').toLowerCase();
        
        if (!product) {
            return res.status(400).json({ success: false, error: 'Product is required.' });
        }
        
      
        
        // Try reading crash.json directly from src/config
        let configContent = null;
        try {
            // First try relative to CWD
            configContent = fs.readFileSync('backend/src/config/crash.json', 'utf8');
            console.log('Successfully read crash.json from src/config');
        } catch (err) {
            console.log(`Could not read from src/config: ${err.message}`);
            
        }
        
        // If we get here, we have found and read the file
        try {
            const configData = JSON.parse(configContent);
        // Return the product-specific crash configuration or an empty array if not found
        const productConfig = configData[product] || [];
            return res.json({ success: true, config: productConfig });
        } catch (err) {
            console.error(`Error parsing crash config JSON: ${err.message}`);
            return res.status(500).json({ 
                success: false, 
                error: `Error parsing crash config: ${err.message}`,
                content: configContent
            });
        }
    } catch (error) {
        console.error('Error fetching crash configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch crash configuration.' });
    }
});

// Endpoint to get monkey configuration
router.get('/get-monkey-config', (req, res) => {
    try {
        // Path to monkey_config.json
        const configFilePath = path.resolve(process.cwd(), 'backend/src/config/monkey_config.json');
        console.log(`🗂 Monkey config file path: ${configFilePath}`);
        
        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Monkey config file not found.',
                path: configFilePath
            });
        }
        
        // Read the monkey config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        res.json({ success: true, config: configData });
    } catch (error) {
        console.error('Error fetching monkey configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch monkey configuration.' });
    }
});

// Endpoint to get log files for a specific run
router.get('/logs/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        
        const logDir = path.resolve(process.cwd(), `logs/${runId}`);
        console.log(`🗂 Log directory: ${logDir}`);

        if (!fs.existsSync(logDir)) {
            return res.status(404).json({ success: false, error: 'Log directory not found.' });
        }
        
        // Get all log files in the directory
        const logFiles = fs.readdirSync(logDir)
            .filter(file => file.endsWith('.txt'))
            .map(file => ({ 
                name: file,
                path: `${runId}/${file}`,
                size: fs.statSync(path.join(logDir, file)).size
            }));

        // Always add screen recording entry (show view option always)
        const recordingFile = 'screen_recording.mp4';
        const recordingPath = path.join(logDir, recordingFile);
        let recordingStats = null;
        let recordingExists = false;
        try {
            if (fs.existsSync(recordingPath)) {
                recordingStats = fs.statSync(recordingPath);
                recordingExists = true;
            }
        } catch (e) {
            // ignore
        }
        logFiles.push({
            name: 'Screen Recording (MP4)',
            path: `${runId}/${recordingFile}`,
            size: recordingStats ? recordingStats.size : 0,
            isRecording: true,
            available: recordingExists
        });
        
        res.json({ success: true, logFiles });
    } catch (error) {
        console.error('Error fetching log files:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch log files.' });
    }
});

// Endpoint to download a specific log file
router.get('/logs/download/:runId/:filename', (req, res) => {
    try {
        const { runId, filename } = req.params;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const logFilePath = path.resolve(process.cwd(), `logs/${runId}/${filename}`);
        
        console.log(`Downloading log file: ${logFilePath}`);
        if (!fs.existsSync(logFilePath)) {
            return res.status(404).json({ success: false, error: 'Log file not found.' });
        }
        
        res.download(logFilePath);
    } catch (error) {
        console.error('Error downloading log file:', error);
        res.status(500).json({ success: false, error: 'Failed to download log file.' });
    }
});

// Endpoint to view the content of a log file
router.get('/logs/view/:runId/:filename', (req, res) => {
    try {
        const { runId, filename } = req.params;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const logFilePath = path.resolve(process.cwd(), `logs/${runId}/${filename}`);
        
        if (!fs.existsSync(logFilePath)) {
            return res.status(404).json({ success: false, error: 'Log file not found.' });
        }
        
        // Read file content
        const content = fs.readFileSync(logFilePath, 'utf8');
        
        // Return the content as JSON
        res.json({ 
            success: true, 
            content 
        });
    } catch (error) {
        console.error('Error viewing log file:', error);
        res.status(500).json({ success: false, error: 'Failed to view log file.' });
    }
});

// Add endpoint to save a run permanently
router.post('/runs/:runId/save-permanent', async (req, res) => {
    try {
        const { runId } = req.params;
        const { label, savedBy } = req.body;

        if (!runId || !label || !savedBy) {
            return res.status(400).json({ 
                success: false, 
                error: 'Run ID, label, and savedBy are required.' 
            });
        }

        // Check if run exists
        const run = await Run.findOne({ runId });
        if (!run) {
            return res.status(404).json({ 
                success: false, 
                error: 'Run not found.' 
            });
        }

        // Check if already saved permanently
        const existingPermanentRun = await PermanentRun.findOne({ runId });
        if (existingPermanentRun) {
            return res.status(400).json({ 
                success: false, 
                error: 'Run is already saved permanently.' 
            });
        }

        // Save run permanently
        const permanentRun = new PermanentRun({
            runId,
            label,
            savedBy,
            product: run.product
        });
        await permanentRun.save();

        res.json({ 
            success: true, 
            message: 'Run saved permanently.',
            data: permanentRun 
        });
    } catch (error) {
        console.error('Error saving run permanently:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to save run permanently.' 
        });
    }
});

// Add endpoint to check if a run is saved permanently
router.get('/runs/:runId/permanent-status', async (req, res) => {
    try {
        const { runId } = req.params;
        const permanentRun = await PermanentRun.findOne({ runId });
        
        res.json({ 
            success: true, 
            isPermanent: !!permanentRun,
            data: permanentRun 
        });
    } catch (error) {
        console.error('Error checking permanent status:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to check permanent status.' 
        });
    }
});

// Add endpoint to get all permanent runs
router.get('/permanent-runs', async (req, res) => {
    try {
        const { product } = req.query;
        let query = {};
        if (product) {
            query.product = product.toLowerCase();
        }
        
        const permanentRuns = await PermanentRun.find(query).sort({ savedAt: -1 });
        res.json({ 
            success: true, 
            data: permanentRuns 
        });
    } catch (error) {
        console.error('Error fetching permanent runs:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to fetch permanent runs.' 
        });
    }
});

// Modify the delete endpoint to check for permanent status
router.delete('/run/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        const { override } = req.query; // Add admin override option
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }

        // Check if run is permanent
        const permanentRun = await PermanentRun.findOne({ runId });
        if (permanentRun && !override) {
            return res.status(403).json({ 
                success: false, 
                error: 'This run is saved permanently and cannot be deleted without admin permission.',
                isPermanent: true,
                permanentData: permanentRun
            });
        }
        
        console.log(`Deleting run data for: ${runId}`);
        
        // If admin override, delete permanent run record first
        if (permanentRun && override) {
            await PermanentRun.deleteOne({ runId });
        }

        // Rest of your existing delete logic
        const deleteRunsResult = await Run.deleteMany({ runId });
        const deleteScreenshotsResult = await Screenshot.deleteMany({ runId });
        
        // Delete screenshot directory
        const screenshotDir = path.resolve(process.cwd(), 'frontend/public/images', runId);
        if (fs.existsSync(screenshotDir)) {
            fs.rmSync(screenshotDir, { recursive: true, force: true });
            console.log(`Deleted screenshot directory: ${screenshotDir}`);
        }
        
        // Delete log directory
        const logDir = path.resolve(process.cwd(), 'logs', runId);
        if (fs.existsSync(logDir)) {
            fs.rmSync(logDir, { recursive: true, force: true });
            console.log(`Deleted log directory: ${logDir}`);
        }
        
        res.json({ 
            success: true, 
            message: `Run ${runId} deleted successfully`,
            deletedData: {
                runs: deleteRunsResult.deletedCount,
                screenshots: deleteScreenshotsResult.deletedCount,
                screenshotDir: fs.existsSync(screenshotDir) ? 'Failed to delete' : 'Deleted',
                logDir: fs.existsSync(logDir) ? 'Failed to delete' : 'Deleted'
            }
        });
    } catch (error) {
        console.error(`Error deleting run ${req.params.runId}:`, error);
        res.status(500).json({ success: false, error: 'Failed to delete run data.' });
    }
});

// Modify the delete all endpoint to respect permanent runs
router.delete('/runs/all', async (req, res) => {
    try {
        const { product } = req.query;
        if (!product) {
            return res.status(400).json({ success: false, error: 'Product parameter is required' });
        }

        console.log(`Deleting ALL run data for product: ${product}`);

        // Get permanent runs for this product to exclude them
        const permanentRuns = await PermanentRun.find({ 
            product: product.toLowerCase() 
        });
        const permanentRunIds = permanentRuns.map(run => run.runId);

        // Delete MongoDB records for specific product, excluding permanent runs
        const deleteRunsResult = await Run.deleteMany({ 
            product: product.toLowerCase(),
            runId: { $nin: permanentRunIds }
        });
        const deleteScreenshotsResult = await Screenshot.deleteMany({ 
            product: product.toLowerCase(),
            runId: { $nin: permanentRunIds }
        });
        
        // Get all runs for this product that should be deleted
        const runsToDelete = await Run.find({
            product: product.toLowerCase(),
            runId: { $nin: permanentRunIds }
        });

        const parentDirectory = path.resolve(process.cwd());
        let deletedScreenshotDirs = 0;
        let deletedLogDirs = 0;

        // Delete directories for each non-permanent run
        for (const run of runsToDelete) {
            try {
                // Delete screenshot directory
                const screenshotDir = path.join(parentDirectory, 'frontend/public/images', run.runId);
                if (fs.existsSync(screenshotDir)) {
                    fs.rmSync(screenshotDir, { recursive: true, force: true });
                    console.log(`Deleted screenshot directory: ${screenshotDir}`);
                    deletedScreenshotDirs++;
                }
        
                // Delete log directory
                const logDir = path.join(parentDirectory, 'logs', run.runId);
                if (fs.existsSync(logDir)) {
                    fs.rmSync(logDir, { recursive: true, force: true });
                    console.log(`Deleted log directory: ${logDir}`);
                    deletedLogDirs++;
                }
            } catch (err) {
                console.error(`Error deleting directories for run ${run.runId}:`, err);
                // Continue with other runs even if one fails
            }
        }
        
        res.json({ 
            success: true, 
            message: `All non-permanent runs for product ${product} deleted successfully`,
            deletedData: {
                runs: deleteRunsResult.deletedCount,
                screenshots: deleteScreenshotsResult.deletedCount,
                screenshotDirectories: deletedScreenshotDirs,
                logDirectories: deletedLogDirs,
                permanentRunsSkipped: permanentRunIds.length
            }
        });
    } catch (error) {
        console.error('Error deleting all runs:', error);
        res.status(500).json({ success: false, error: 'Failed to delete all run data.' });
    }
});

// Add endpoint for downloading recordings
router.get('/recordings/download/:runId/:filename', (req, res) => {
    try {
        const runId = decodeURIComponent(req.params.runId);
        const filename = decodeURIComponent(req.params.filename);
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const recordingPath = path.resolve(process.cwd(), 'logs', runId, filename);
        
        if (!fs.existsSync(recordingPath)) {
            return res.status(404).json({ success: false, error: 'Recording file not found.' });
        }
        
        // Set headers for download
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        // Stream the file
        const fileStream = fs.createReadStream(recordingPath);
        fileStream.pipe(res);
        
        fileStream.on('error', (error) => {
            console.error(`Error streaming file: ${error.message}`);
            if (!res.headersSent) {
                res.status(500).json({ success: false, error: 'Error streaming file.' });
            }
        });
    } catch (error) {
        console.error('Error downloading recording:', error);
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Failed to download recording.' });
        }
    }
});

// Update the view endpoint to support streaming
router.get('/recordings/view', (req, res) => {
    try {
        const { runId, filename } = req.query;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required as query parameters.' });
        }
        
        // Generate the video source URL
        const videoSrc = `/api/recordings/${encodeURIComponent(runId)}/${encodeURIComponent(filename)}`;
        
        // Serve an HTML page with the video player
        const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Recording - ${runId}</title>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
            <style>
                body {
                    background-color: #f8f9fa;
                    padding: 20px;
                }
                .video-container {
                    max-width: 1200px;
                    margin: 0 auto;
                    background: white;
                    border-radius: 8px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    padding: 20px;
                }
                video {
                    width: 100%;
                    max-height: 80vh;
                    border-radius: 4px;
                    object-fit: contain;
                }
                h2 {
                    margin-bottom: 20px;
                    color: #333;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="video-container">
                    <h2>Screen Recording</h2>
                    <video controls autoplay preload="auto">
                        <source src="${videoSrc}" type="video/mp4">
                        Your browser does not support the video tag.
                    </video>
                    <div class="d-flex justify-content-end mt-3">
                        <button class="btn btn-secondary" onclick="window.close()">Close</button>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;
        
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    } catch (error) {
        console.error('Error serving video player page:', error);
        res.status(500).json({ success: false, error: 'Failed to serve video player page.' });
    }
});

// Update the recordings endpoint to support streaming
router.get('/recordings/:runId/:filename', (req, res) => {
    try {
        const runId = decodeURIComponent(req.params.runId);
        const filename = decodeURIComponent(req.params.filename);
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const recordingPath = path.resolve(process.cwd(), 'logs', runId, filename);
        
        if (!fs.existsSync(recordingPath)) {
            return res.status(404).json({ success: false, error: 'Recording file not found.' });
        }
        
        // Get file stats
        const stat = fs.statSync(recordingPath);
        const fileSize = stat.size;
        const range = req.headers.range;

        if (range) {
            // Parse range
            const parts = range.replace(/bytes=/, "").split("-");
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
            const chunksize = (end - start) + 1;
            
            // Create read stream for range
            const stream = fs.createReadStream(recordingPath, { start, end });
            
            // Set streaming headers
            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunksize,
                'Content-Type': 'video/mp4'
            });
            
            // Stream the chunk
            stream.pipe(res);
        } else {
            // No range requested, send entire file
            res.writeHead(200, {
                'Content-Length': fileSize,
                'Content-Type': 'video/mp4'
            });
            
            // Stream the file
            fs.createReadStream(recordingPath).pipe(res);
        }
    } catch (error) {
        console.error('Error serving recording file:', error);
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Failed to serve recording file.' });
        }
    }
});

// Add endpoint to download a complete report of a test run
router.get('/download-report/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        const { product: productQuery } = req.query;
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        
        console.log(`Generating report for run: ${runId}`);
        
        // Check if the required directories exist
        const parentDirectory = path.resolve(process.cwd());
        const screenshotDir = path.join(parentDirectory, 'frontend/public/images', runId);
        const logDir = path.join(parentDirectory, 'logs', runId);
        console.log(`Download-report : logDir directory: ${logDir}`);
        console.log(`Download-report : Screenshot directory: ${screenshotDir}`);
        
        // Create a temporary zip file
        const archiver = require('archiver');
        const zipFileName = `${runId}_report.zip`;
        const zipFilePath = path.join(parentDirectory, 'temp', zipFileName);
        
        // Ensure temp directory exists
        const tempDir = path.join(parentDirectory, 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        
        // Create a file to stream archive data to
        const output = fs.createWriteStream(zipFilePath);
        const archive = archiver('zip', {
            zlib: { level: 9 } // Sets the compression level
        });
        
        // Listen for all archive data to be written
        output.on('close', function() {
            console.log(`Archive created: ${archive.pointer()} total bytes`);
            
            // Set headers for file download
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', `attachment; filename=${zipFileName}`);
            
            // Stream the file
            const fileStream = fs.createReadStream(zipFilePath);
            fileStream.pipe(res);
            
            // Clean up the temp file after it's been sent
            fileStream.on('end', () => {
                fs.unlinkSync(zipFilePath);
                console.log(`Temporary zip file deleted: ${zipFilePath}`);
            });
        });
        
        // Handle errors
        archive.on('error', function(err) {
            console.error('Error creating archive:', err);
            fs.unlink(zipFilePath, () => {}); // Clean up partial file
            res.status(500).json({ success: false, error: 'Failed to create report archive.' });
        });
        
        // Pipe archive data to the file
        archive.pipe(output);
        
        // Add screenshot directory to the archive if it exists
        if (fs.existsSync(screenshotDir)) {
            archive.directory(screenshotDir, 'screenshots');
        }
        
        // Add log directory to the archive if it exists
        if (fs.existsSync(logDir)) {
            archive.directory(logDir, 'logs');
        }
        
        // Create a data directory in the zip for all MongoDB data
        const mongoData = {};
        
        // Add run data from MongoDB
        const runData = await Run.find({ runId }).lean();
        if (runData.length > 0) {
            mongoData.runs = runData;
        }

        // Add exceptions data
        const ExceptionData = require('../models/ExceptionData');
        const exceptionData = await ExceptionData.findOne({ runId }).lean();
        if (exceptionData) {
            mongoData.exceptions = exceptionData;
        }

        // Add start times data
        const StartTimes = require('../models/StartTimes');
        const startTimesData = await StartTimes.findOne({ runId }).lean();
        if (startTimesData) {
            mongoData.startTimes = startTimesData;
        }

        // Add test status data
        const TestStatus = require('../models/TestStatus');
        const testStatusData = await TestStatus.findOne({ runId }).lean();
        if (testStatusData) {
            mongoData.testStatus = testStatusData;
        }

        // Add screenshots data
        const Screenshot = require('../models/Screenshot');
        const screenshotsData = await Screenshot.find({ runId }).lean();
        if (screenshotsData.length > 0) {
            mongoData.screenshots = screenshotsData;
        }

        // Add all MongoDB data as a single JSON file
        archive.append(JSON.stringify(mongoData, null, 2), { name: 'mongo_data/all_data.json' });

        // Also add individual JSON files for each data type for easier access
        Object.entries(mongoData).forEach(([key, value]) => {
            archive.append(JSON.stringify(value, null, 2), { name: `mongo_data/${key}.json` });
        });
        
        // Finalize the archive
        archive.finalize();
        
    } catch (error) {
        console.error(`Error generating report for run ${req.params.runId}:`, error);
        res.status(500).json({ success: false, error: 'Failed to generate report.' });
    }
});

// Debug endpoint to check crash.json directly
router.get('/debug-crash-config', (req, res) => {
    try {
        const directPath = path.join(__dirname, '../src/config/crash.json');
        console.log(`Direct path to crash.json: ${directPath}`);
        
        const exists = fs.existsSync(directPath);
        console.log(`File exists: ${exists}`);
        
        if (exists) {
            const content = fs.readFileSync(directPath, 'utf8');
            return res.send({ 
                success: true, 
                path: directPath,
                exists: exists,
                content: content
            });
        } else {
            return res.send({ 
                success: false, 
                path: directPath,
                exists: exists,
                error: 'File not found'
            });
        }
    } catch (error) {
        console.error('Debug error:', error);
        res.status(500).send({ error: error.message, stack: error.stack });
    }
});

// Endpoint to get cold/warm start times for a run
router.get('/start-times/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        const StartTimes = require('../models/StartTimes');
        const doc = await StartTimes.findOne({ runId });
        if (!doc) {
            return res.status(404).json({ success: false, error: 'No start times found for this run ID.' });
        }
        res.json({ success: true, data: doc });
    } catch (error) {
        console.error('Error fetching start times:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch start times.' });
    }
});

// Add route to serve extracted files
router.use('/temp', express.static(path.join(process.cwd(), 'temp')));

// Shared Link Routes
// Generate a shareable link for a specific run
router.post('/share/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        
        // Check if the run exists
        const run = await Run.findOne({ runId });
        if (!run) {
            return res.status(404).json({ 
                success: false, 
                error: 'Run not found' 
            });
        }

        // Generate a unique share token
        const shareToken = crypto.randomBytes(16).toString('hex');
        
        // Store the share token with runId (in a real app, you'd use a database)
        // For now, we'll use a simple in-memory store
        if (!global.sharedLinks) {
            global.sharedLinks = new Map();
        }
        global.sharedLinks.set(shareToken, {
            runId,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        });

        // Generate the shareable URL
        const baseUrl = req.protocol + '://' + req.get('host');
        
        // In development, use the frontend URL if available
        const isDevelopment = process.env.NODE_ENV === 'development';
        const currentPort = process.env.PORT || 5002;
        const frontendUrl = process.env.FRONTEND_URL || `http://localhost:${currentPort === '5001' ? '3003' : '3002'}`;
        
        const shareUrl = isDevelopment ? 
            `${frontendUrl}/shared/${shareToken}` : 
            `${baseUrl}/shared/${shareToken}`;
        
        res.json({
            success: true,
            shareUrl,
            shareToken,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        });
    } catch (error) {
        console.error('Error generating share link:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to generate share link' 
        });
    }
});

// Get shared run data
router.get('/shared/:shareToken', async (req, res) => {
    try {
        const { shareToken } = req.params;
        
        // Check if share token exists and is valid
        if (!global.sharedLinks || !global.sharedLinks.has(shareToken)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Share link not found or expired' 
            });
        }

        const shareData = global.sharedLinks.get(shareToken);
        
        // Check if link has expired
        if (new Date() > shareData.expiresAt) {
            global.sharedLinks.delete(shareToken);
            return res.status(410).json({ 
                success: false, 
                error: 'Share link has expired' 
            });
        }

        const { runId } = shareData;
        
        // Check if the run still exists in database
        const run = await Run.findOne({ runId });
        if (!run) {
            return res.status(404).json({ 
                success: false, 
                error: 'Run data has been deleted or is no longer available' 
            });
        }

        // Get all data for this run
        const runs = await Run.find({ runId }).sort({ timestamp: 1 });
        
        // Get test status
        const TestStatus = require('../models/TestStatus');
        const testStatus = await TestStatus.findOne({ runId });
        
        // Get exceptions
        const ExceptionData = require('../models/ExceptionData');
        const exceptions = await ExceptionData.findOne({ runId });
        
        // Get start times
        const StartTimes = require('../models/StartTimes');
        const startTimes = await StartTimes.findOne({ runId });
        
        // Get screenshots
        const screenshots = await Screenshot.find({ runId }).sort({ timestamp: 1 });

        res.json({
            success: true,
            data: {
                runId,
                runs,
                testStatus,
                exceptions,
                startTimes,
                screenshots
            }
        });
    } catch (error) {
        console.error('Error fetching shared run data:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to fetch shared run data' 
        });
    }
});

module.exports = router;