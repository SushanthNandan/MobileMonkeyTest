const { takeScreenshot, setScreenshotFlag } = require('./modules/screenshotUtils');
const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey,stopMonkey} = require('./modules/monkeyController');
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


async function mainLoop(durationInMinutes) {

    const startTime = Date.now(); // Record the start time
    const durationInMilliseconds = durationInMinutes * 60 * 1000; // Convert minutes to milliseconds

    await startMonkey(PACKAGE_NAME);

    // Poll CPU, Memory, Framerate
    setInterval(async () => {
        try {
            const combinedCommand = `
                adb shell top -n 1 | grep ${PROCCESS_NAME} &&
                adb shell dumpsys meminfo ${PACKAGE_NAME} &&
                adb shell dumpsys gfxinfo ${PACKAGE_NAME} | grep -E 'Janky|Frames'
            `;
            const cpuOutput = await runCommand(combinedCommand, 'CPU , MEMORY and FRAMERATE');
            log( cpuOutput);
            //console.log('CPU Output:', cpuOutput);

        } catch (err) {
            console.error('Error running command:', err);
        }
    }, 5000);

    // Every minute, make sure Wi-Fi is ON
    setInterval(() => {
        ensureWiFiEnabled();
    }, 20000);


    // Start logcat and pass a callback for additional logging
    startLogcat();


    setInterval(() => {
        takeScreenshot();
    }, 3000);

    while (true) {
        try {

            const currentTime = Date.now();
            const elapsedTime = currentTime - startTime;

            // Exit the loop if the elapsed time exceeds the specified duration
            if (elapsedTime >= durationInMilliseconds) {
                console.error(`Monkey Test Reached Configured Time : ${durationInMinutes} Minutes . Exiting...`);
                monkeyLogs(`Monkey Test Reached Configured Time : ${durationInMinutes} Minutes . Exiting...`);
                await stopMonkey(); // Stop Monkey process
                stopLogcat(); // Stop logcat
                process.exit(0); // Exit the Node.js process
            }

            const currentScreen = await getCurrentScreen();
            const now = Date.now() / 1000;

            const screenTimers = getScreenTimers(); // Access the shared screenTimers

            if (!screenTimers[currentScreen]){
                updateScreenTimer(currentScreen, now); // Update the shared screenTimers
            }

            const elapsed = now - screenTimers[currentScreen];
            const limit = getScreenLimits()[currentScreen] || 0;

            monkeyLogs(`Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s out of ${limit}s `);

            if (limit > 0 && elapsed > limit) {
                await attemptRecovery(currentScreen);
                updateScreenTimer(currentScreen, Date.now() / 1000); // Update the shared screenTimers
            }
        } catch (err) {
            console.error('Error:', err);
        }

        //await delay(5000);
    }
}
 

// Parse the timeout duration from the command-line arguments
const args = process.argv.slice(2); // Get command-line arguments
const timeoutArg = args.find(arg => arg.startsWith('--timeout='));
const timeoutInMinutes = timeoutArg ? parseInt(timeoutArg.split('=')[1], 10) : 1; // Default to 1 minute if not provided

if (isNaN(timeoutInMinutes) || timeoutInMinutes <= 0) {
    console.error('Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    process.exit(1); // Exit with an error code
}

mainLoop(timeoutInMinutes);
 