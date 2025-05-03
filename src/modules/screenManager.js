const { execCmd } = require('./adbUtils');
const fs = require('fs');
const xml2js = require('xml2js');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const { resumeMonkey,pauseMonkey, stopMonkey, startMonkey } = require('./monkeyController');
const { loadAppConfig } = require('./appConfigLoader');
const { setScreenTimers, getScreenTimers } = require('./stateManager');
const { takeScreenshot, setScreenshotFlag } = require('./screenshotUtils');
const path = require('path');

const crashConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/crash.json'), 'utf8')); // Load crash.json

const Tesseract = require('tesseract.js');

const visitedDeeplinks = new Set(); // Track visited deep links in the current session

const deeplinkConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/deeplink_config.json'), 'utf8'));

const { SS_PATH } = require('./config'); // Import the global path


// Load the app configuration
const { appConfig, deviceId } = loadAppConfig();

const PACKAGE_NAME = appConfig.packageName;
const ACTIVITY_NAME = appConfig.activityName;
const PROCCESS_NAME = appConfig.processName;

const screenConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/screen_config.json'), 'utf8'));

const screenLimits = Object.fromEntries(
    Object.entries(screenConfig[appConfig.appName.toLowerCase()] || {}).map(([screen, config]) => [screen, config.timeout])
);

function getScreenLimits() {
    return screenLimits;
}

async function attemptRecovery(currentScreen) {
    monkeyLogs('Attempting recovery...');
    monkeyLogs('Screen stuck. Resetting app...');
    console.warn('Screen stuck. Resetting app...');
    setScreenTimers({}); // Reset the screenTimers

    await stopMonkey();
    //await pauseMonkey();

    const appName = appConfig.appName.toLowerCase(); // Get the app name (e.g., "my11circle" or "rummycircle")
    const deeplinks = deeplinkConfig[appName]?.deeplinks || [];

    // Filter out already visited deep links
    const availableDeeplinks = deeplinks.filter(link => !visitedDeeplinks.has(link));

    if (availableDeeplinks.length === 0) {
        console.warn('No unvisited deep links available. letting Monkey take over...');
        monkeyLogs('No unvisited deep links available. letting Monkey take over...');
    } else {
        // Pick a random deep link from the available list
        const deeplink = availableDeeplinks[Math.floor(Math.random() * availableDeeplinks.length)];
        visitedDeeplinks.add(deeplink); // Mark the deep link as visited
        console.warn(`Launching deep link: ${deeplink}`);
        monkeyLogs(`Launching deep link: ${deeplink}`);
        await execCmd(`adb -s ${deviceId} shell am start -n "${ACTIVITY_NAME}" -a android.intent.action.VIEW -d "${deeplink}"`);
        console.warn('Waiting for the app to load...');
        await delay(10000);
    }


   //await resumeMonkey();
   await startMonkey(PACKAGE_NAME);

}



async function getCurrentScreen() {
 
    monkeyLogs('Getting current screen...');
    const filename = await takeScreenshot();
    const imagePath = path.resolve(process.cwd(), SS_PATH,  path.basename(filename)); // Fix the path

    const result = await Tesseract.recognize(
      imagePath,
      'eng',
      {
        //logger: m => console.log(m), // logs progress
      }
    );

    console.log('\n=== Detected Text ===\n');
    console.log(result.data.text);

    const detectedText = result.data.text; // Extract the detected text
    const appName = appConfig.appName.toLowerCase(); // Get the app name (e.g., "my11circle" or "rummycircle")
    const crashKeywords = crashConfig[appName] || []; // Get crash keywords for the product
    console.log('Crash Keywords:', crashKeywords);

    // Check if detected text contains any crash keywords
    if (crashKeywords.some(keyword => detectedText.includes(keyword))) {
        console.warn('⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔ Crash detected. ❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌');
        log('⛔ Crash detected. ❌');
        monkeyLogs('⛔ Crash detected. ❌');
        setScreenshotFlag(false); // Disable screenshots
        await stopMonkey();
        // Exit the process
        process.exit(1);
    }
     
    const productScreenConfig = screenConfig[appName] || {}; // Get screen config for the product
    console.log('Product Screen Config:', productScreenConfig);
    // Check if the detected text matches any screen configuration keywords
    for (const [screen, config] of Object.entries(productScreenConfig)) {
        if (config.keywords.some(keyword => detectedText.includes(keyword))) {
            console.warn(`Current Screen: ${screen}`);
            return screen;
        }
    }

    console.error('Unknown Screen: If you want to configure this screen, do it using api call /api/screen_config or refer README.md for more details.');
    return 'Unknown';
}

module.exports = {
    getCurrentScreen,
    attemptRecovery,
    getScreenLimits
};