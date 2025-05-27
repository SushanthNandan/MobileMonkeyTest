const fs = require('fs');
const path = require('path');

function loadAppConfig() {
    
    const configsDir = path.join(__dirname, '../config/apps');
    console.log(`[AppConfigLoader] Loading app configs from directory: ${configsDir}`);
    
    // Get all app config files
    const appConfigs = {};
    
    try {
        const files = fs.readdirSync(configsDir);
        
        files.forEach(file => {
            if (file.endsWith('.json')) {
                const appName = path.basename(file, '.json');
                const configFile = fs.readFileSync(path.join(configsDir, file), 'utf8');
                appConfigs[appName] = JSON.parse(configFile);
            }
        });
        
        console.log(`[AppConfigLoader] Loaded app configs: ${Object.keys(appConfigs).join(', ')}`);
    } catch (error) {
        console.error(`[AppConfigLoader] Error loading app configs from directory: ${error.message}`);
        // Provide a minimal default in case of error
        appConfigs['my11circle-prod'] = {
            name: "My11Circle-prod",
            packageName: "com.games24x7.my11circle.fantasycricket",
            activityName: "com.games24x7.my11circle.fantasycricket/com.games24x7.coregame.common.deeplink.DeepLinkActivity"
        };
    }
    
    // Get the app flag from the terminal (e.g., `node monkey_runner.js --app=my11circle`)
    const args = process.argv.slice(2);
    const appFlag = args.find(arg => arg.startsWith('--app=')) || '--app=my11circle-prod';
    const selectedApp = appFlag.split('=')[1];

    console.log('[AppConfigLoader] Selected App: ',selectedApp);
    // Validate the selected app
    if (!appConfigs[selectedApp]) {
        console.error(`[AppConfigLoader] Invalid app flag: ${selectedApp}. Available options are: ${Object.keys(appConfigs).join(', ')}`);
        process.exit(1);
    }

    // Get the device ID flag from the terminal (e.g., `--device-id=192.168.100.39:7417`)
    const deviceFlag = args.find(arg => arg.startsWith('--device-id='));
    const deviceId = deviceFlag ? deviceFlag.split('=')[1] : null;

    console.log('[AppConfigLoader] Device ID: ',deviceId);
    // Get APK name from command line
    const apkArg = args.find(arg => arg.startsWith('--APK_NAME='));
    const apk = apkArg ? apkArg.split('=')[1] : null;
    console.log(`[AppConfigLoader] Using APK: ${apk}`);


    // Get API URL from command line or use default
    const apiUrlArg = args.find(arg => arg.startsWith('--api-url='));
    const API_URL = process.env.REACT_APP_API_URL || `http://monkeycontroller.js.wrong.url:${port}`;
    
    if (apiUrlArg) {
        const urlValue = apiUrlArg.split('=')[1];
        try {
            // Validate URL format
            new URL(urlValue);
            API_URL = urlValue;
            console.log(`[AppConfigLoader] Using provided API URL: ${API_URL}`);
        } catch (error) {
            console.error(`[AppConfigLoader] Invalid API URL format: ${urlValue}`);
            console.warn(`[AppConfigLoader] Falling back to default URL: ${API_URL}`);
        }
    } else {
        console.log(`[AppConfigLoader] No API URL provided, using default: ${API_URL}`);
    }

    // Validate the device ID (optional validation logic)
    if (!deviceId) {
        console.warn('[AppConfigLoader] No device ID provided. Default device will be used.');
    } else {
        console.log(`[AppConfigLoader] Selected Device ID: ${deviceId}`);
    }

    // Load the selected app configuration
    const appConfig = appConfigs[selectedApp];
    console.log(`[AppConfigLoader] Selected App: ${appConfig.name}`);
    console.log(`[AppConfigLoader] Package Name: ${appConfig.packageName}`);
    console.log(`[AppConfigLoader] Activity Name: ${appConfig.activityName}`);

    return { appConfig, deviceId, apk, API_URL };
}


function getAppConfig(selectedApp) {
    
    const configsDir = path.join(__dirname, '../config/apps');
    console.log(`[AppConfigLoader] Loading app configs from directory: ${configsDir}`);
    
    // Get all app config files
    const appConfigs = {};
    
    try {
        const files = fs.readdirSync(configsDir);
        
        files.forEach(file => {
            if (file.endsWith('.json')) {
                const appName = path.basename(file, '.json');
                const configFile = fs.readFileSync(path.join(configsDir, file), 'utf8');
                appConfigs[appName] = JSON.parse(configFile);
            }
        });
        
        console.log(`[AppConfigLoader] Loaded app configs: ${Object.keys(appConfigs).join(', ')}`);
    } catch (error) {
        console.error(`[AppConfigLoader] Error loading app configs from directory: ${error.message}`);
        // Provide a minimal default in case of error
        appConfigs['my11circle-prod'] = {
            name: "My11Circle-prod",
            packageName: "com.games24x7.my11circle.fantasycricket",
            activityName: "com.games24x7.my11circle.fantasycricket/com.games24x7.coregame.common.deeplink.DeepLinkActivity"
        };
    }
    
   
    // Validate the selected app
    if (!appConfigs[selectedApp]) {
        console.error(`[AppConfigLoader] Invalid app flag: ${selectedApp}. Available options are: ${Object.keys(appConfigs).join(', ')}`);
        process.exit(1);
    }
    // Load the selected app configuration
    const appConfig = appConfigs[selectedApp];
    console.log(`[AppConfigLoader] Selected App: ${appConfig.name}`);
    console.log(`[AppConfigLoader] Package Name: ${appConfig.packageName}`);
    console.log(`[AppConfigLoader] Activity Name: ${appConfig.activityName}`);

    return { appConfig};
}

module.exports = {
    loadAppConfig,getAppConfig
};