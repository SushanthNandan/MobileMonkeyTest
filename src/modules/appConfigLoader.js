const fs = require('fs');
const path = require('path');

function loadAppConfig() {
    const appConfigs = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/app_config.json'), 'utf8'));

    // Get the app flag from the terminal (e.g., `node monkey_runner.js --app=my11circle`)
    const args = process.argv.slice(2);
    const appFlag = args.find(arg => arg.startsWith('--app=')) || '--app=my11circle';
    const selectedApp = appFlag.split('=')[1];

    // Validate the selected app
    if (!appConfigs[selectedApp]) {
        console.error(`Invalid app flag: ${selectedApp}. Available options are: ${Object.keys(appConfigs).join(', ')}`);
        process.exit(1);
    }

    // Load the selected app configuration
    const appConfig = appConfigs[selectedApp];
    console.log(`Selected App: ${appConfig.appName}`);
    console.log(`Package Name: ${appConfig.packageName}`);
    console.log(`Activity Name: ${appConfig.activityName}`);

    return appConfig;
}

module.exports = {
    loadAppConfig
};