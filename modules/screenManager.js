const { execCmd } = require('./adbUtils');
const fs = require('fs');
const xml2js = require('xml2js');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const { resumeMonkey,pauseMonkey } = require('./monkeyController');
const { loadAppConfig } = require('./appConfigLoader');
const { setScreenTimers, getScreenTimers } = require('./stateManager');

const visitedDeeplinks = new Set(); // Track visited deep links in the current session
const deeplinkConfig = JSON.parse(fs.readFileSync('deeplink_config.json', 'utf8'));


// Load the app configuration
const appConfig = loadAppConfig();
const PACKAGE_NAME = appConfig.packageName;
const ACTIVITY_NAME = appConfig.activityName;
const PROCCESS_NAME = appConfig.processName;

const screenConfig = JSON.parse(fs.readFileSync('screen_config.json', 'utf8'));

const screenLimits = Object.fromEntries(
    Object.entries(screenConfig).map(([screen, config]) => [screen, config.timeout])
);

function getScreenLimits() {
    return screenLimits;
}

async function attemptRecovery(currentScreen) {
    monkeyLogs('Attempting recovery...');
    monkeyLogs('Screen stuck. Resetting app...');
    console.warn('Screen stuck. Resetting app...');

    await pauseMonkey();
   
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
        await execCmd(`adb shell am start -n "${ACTIVITY_NAME}" -a android.intent.action.VIEW -d "${deeplink}"`);
        await delay(10000);
        console.warn('Waiting for the app to load...');
    }

    setScreenTimers({}); // Reset the screenTimers
    await delay(5000);
    await resumeMonkey();

}



async function getCurrentScreen() {
    await pauseMonkey();
    monkeyLogs('Getting current screen...');
    await execCmd('adb shell uiautomator dump & adb pull /sdcard/window_dump.xml');
    let output = await execCmd('grep "RELAUNCH" window_dump.xml',true);
    if (output) {
        console.warn('⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔ Crash detected. ❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌');
        log('⛔ Crash detected. ❌');
        monkeyLogs('⛔ Crash detected. ❌');
    }
    resumeMonkey();
    const xml = fs.readFileSync('window_dump.xml', 'utf8');
    const parsed = await xml2js.parseStringPromise(xml);
    const nodes = JSON.stringify(parsed);
    
    for (const [screen, config] of Object.entries(screenConfig)) {
        if (config.keywords.some(keyword => nodes.includes(keyword))) {
            console.warn(`Current Screen: ${screen}`);
            return screen;
        }
    }
    console.error('Unknown Screen : if you want to configure this screen, configure it in screen_config.json file');
    return 'Unknown';
}

module.exports = {
    getCurrentScreen,
    attemptRecovery,
    getScreenLimits
};