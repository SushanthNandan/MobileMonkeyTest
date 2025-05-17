const fs = require('fs');
const path = require('path');

function loadAppConfig() {

    console.log(`Loading app config from: ${path.join(__dirname, '../config/app_config.json')}`);
    const appConfigs = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/app_config.json'), 'utf8'));
    console.log(`App configs: ${appConfigs}`);
    // Get the app flag from the terminal (e.g., `node monkey_runner.js --app=my11circle`)
    const args = process.argv.slice(2);
    const appFlag = args.find(arg => arg.startsWith('--app=')) || '--app=my11circle-prod';
    const selectedApp = appFlag.split('=')[1];

    // Validate the selected app
    if (!appConfigs[selectedApp]) {
        console.error(`Invalid app flag: ${selectedApp}. Available options are: ${Object.keys(appConfigs).join(', ')}`);
        process.exit(1);
    }

    // Get the device ID flag from the terminal (e.g., `--device-id=192.168.100.39:7417`)
    const deviceFlag = args.find(arg => arg.startsWith('--device-id='));
    const deviceId = deviceFlag ? deviceFlag.split('=')[1] : null;


    const APK_NAME = args.find(arg => arg.startsWith('--APK_NAME='));
    const apk = deviceFlag ? APK_NAME.split('=')[1] : null;

    const apiUrlArg = args.find(arg => arg.startsWith('--api-url='));
    const API_URL = deviceFlag ? apiUrlArg.split('=')[1] : null;
     

    // Validate the device ID (optional validation logic)
    if (!deviceId) {
        console.warn('No device ID provided. Default device will be used.');
    } else {
        console.log(`Selected Device ID: ${deviceId}`);
    }

    // Load the selected app configuration
    const appConfig = appConfigs[selectedApp];
    console.log(`Selected App: ${appConfig.appName}`);
    console.log(`Package Name: ${appConfig.packageName}`);
    console.log(`Activity Name: ${appConfig.activityName}`);

    return { appConfig, deviceId ,apk, API_URL};
}

module.exports = {
    loadAppConfig
};