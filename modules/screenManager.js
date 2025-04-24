const { execCmd } = require('./adbUtils');
const fs = require('fs');
const xml2js = require('xml2js');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const { resumeMonkey,pauseMonkey } = require('./monkeyController');
const { loadAppConfig } = require('./appConfigLoader');
const { setScreenTimers, getScreenTimers } = require('./stateManager');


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
    log('Attempting recovery...');
    monkeyLogs('Attempting recovery...');
   // await execCmd('adb shell input keyevent 4'); // Back
    //await delay(5000);
    let screen = await getCurrentScreen();
    log('Screen stuck. Resetting app...');
    monkeyLogs('Screen stuck. Resetting app...');
    await resetAppState();
    
}


async function resetAppState() {
    await pauseMonkey();
    log('Resetting app state...');
    monkeyLogs('Resetting app state...');
    await execCmd(`adb shell am force-stop ${PACKAGE_NAME}`);
    await delay(5000);
    log('Starting app again...');
    monkeyLogs('Starting app again...');
    await execCmd(`adb shell am start -n ${ACTIVITY_NAME}`);
    setScreenTimers({}); // Reset the screenTimers
    await delay(5000);
    await resumeMonkey();
}


async function getCurrentScreen() {
    await pauseMonkey();
    monkeyLogs('Getting current screen...');
    await execCmd('adb shell uiautomator dump');
    await delay(5000);
    await execCmd('adb pull /sdcard/window_dump.xml');
    // Search for Crash "RELAUNCH"
    let output = '';
    try {
        output = await execCmd('grep "RELAUNCH" window_dump.xml');
    } catch (err) {
       // monkeyLogs('No "Crash" found so far 👏');
    }
    if (output) {
        console.warn('⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔ Crash detected. ❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌');
        log('⛔ Crash detected. ❌');
        
    }
    resumeMonkey();
    const xml = fs.readFileSync('window_dump.xml', 'utf8');
    const parsed = await xml2js.parseStringPromise(xml);
    const nodes = JSON.stringify(parsed);
    
    for (const [screen, config] of Object.entries(screenConfig)) {
        if (config.keywords.some(keyword => nodes.includes(keyword))) {
            return screen;
        }
    }
    return 'Unknown Screen : if you want to configure this screen, configure it in screen_config.json file';
}

module.exports = {
    getCurrentScreen,
    attemptRecovery,
    getScreenLimits
};