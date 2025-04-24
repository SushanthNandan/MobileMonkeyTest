const { takeScreenshot, setScreenshotFlag } = require('./modules/screenshotUtils');
const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey,stopMonkey,resumeMonkey,pauseMonkey } = require('./modules/monkeyController');
const { getCurrentScreen,getScreenLimits,attemptRecovery } = require('./modules/screenManager');
const { delay,ensureWiFiEnabled } = require('./modules/systemUtils');
const { log ,monkeyLogs} = require('./modules/logger');
const {runCommand} = require('./modules/adbUtils');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, setScreenTimers, updateScreenTimer } = require('./modules/stateManager');



// Load the app configuration
const appConfig = loadAppConfig();
const PACKAGE_NAME = appConfig.packageName;
const ACTIVITY_NAME = appConfig.activityName;
const PROCCESS_NAME = appConfig.processName;


async function mainLoop() {x
    // Poll CPU, Memory, Framerate
    setInterval(async () => {
        try {
            const cpuOutput = await runCommand(`adb shell top -n 1 | grep ${PROCCESS_NAME}`, 'CPU');
            log('CPU Output:', cpuOutput);
            console.log('CPU Output:', cpuOutput);

            const memoryOutput = await runCommand(`adb shell dumpsys meminfo ${PACKAGE_NAME}`, 'MEMORY');
            log('Memory Output:', memoryOutput);
            console.log('Memory Output:', memoryOutput);

            const framerateOutput = await runCommand(`adb shell dumpsys gfxinfo ${PACKAGE_NAME} | grep -E 'Janky|Frames'`, 'FRAMERATE');
            log('Framerate Output:', framerateOutput);
            console.log('Framerate Output:', framerateOutput);

        } catch (err) {
            console.error('Error running command:', err);
        }
    }, 5000);

    // Every minute, make sure Wi-Fi is ON
    setInterval(() => {
        ensureWiFiEnabled();
    }, 5000);

    await startMonkey(PACKAGE_NAME);

    // Start logcat and pass a callback for additional logging
    startLogcat();


    setInterval(() => {
        takeScreenshot();
    }, 3000);

    while (true) {
        try {

            const currentScreen = await getCurrentScreen();
            const now = Date.now() / 1000;

            const screenTimers = getScreenTimers(); // Access the shared screenTimers

            if (!screenTimers[currentScreen]){
                updateScreenTimer(currentScreen, now); // Update the shared screenTimers
            }

            const elapsed = now - screenTimers[currentScreen];
            const limit = getScreenLimits()[currentScreen] || 0;

            monkeyLogs(`Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s / ${limit}s`);

            if (limit > 0 && elapsed > limit) {
                await attemptRecovery(currentScreen);
                updateScreenTimer(currentScreen, Date.now() / 1000); // Update the shared screenTimers

            }
        } catch (err) {
            console.error('Error:', err);
        }

        await delay(5000);
    }
}
 


mainLoop();
 