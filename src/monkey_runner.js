const { takeScreenshot, setScreenshotFlag } = require('./modules/screenshotUtils');
const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey,stopMonkey} = require('./modules/monkeyController');
const { getCurrentScreen,getScreenLimits,attemptRecovery,updateTestStatus } = require('./modules/screenManager');
const { delay,ensureWiFiEnabled } = require('./modules/systemUtils');
const { log ,monkeyLogs} = require('./modules/logger');
const {runCommand} = require('./modules/adbUtils');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, setScreenTimers, updateScreenTimer } = require('./modules/stateManager');
const { runId} = require('./modules/config'); // Import the global path



// Load the app configuration
const { appConfig, deviceId } = loadAppConfig();
const PACKAGE_NAME = appConfig.packageName;
const ACTIVITY_NAME = appConfig.activityName;
const PROCCESS_NAME = appConfig.processName;

// Store all intervals so we can clear them before exiting
const intervalIds = [];

// Function to clean up all resources before exiting
let isCleaningUp = false;
async function cleanup(exitStatus = 'ABORTED') {
    // Prevent multiple cleanup attempts
    if (isCleaningUp) {
        console.log('Cleanup already in progress...');
        return;
    }
    
    isCleaningUp = true;
    console.log('Starting cleanup process...');
    monkeyLogs('Starting cleanup process...');
    
    try {
        // If we're not exiting due to a crash (which already updates the status), update the test status
        if (exitStatus !== 'FAILED') {
            await updateTestStatus(exitStatus);
        }
        
        // Clear all active intervals
        console.log(`Clearing ${intervalIds.length} intervals...`);
        intervalIds.forEach(id => clearInterval(id));
        
        // Stop external processes
        console.log('Stopping monkey process...');
        await stopMonkey();
        
        console.log('Stopping logcat...');
        stopLogcat();
        
        // Force stop the application to ensure clean state
        console.log(`Force stopping application: ${PACKAGE_NAME}`);
        try {
            await runCommand(`adb -s ${deviceId} shell am force-stop ${PACKAGE_NAME}`);
            monkeyLogs(`Application ${PACKAGE_NAME} force stopped`);
        } catch (err) {
            console.error(`Error force stopping application: ${err.message}`);
        }
        
        // Kill any lingering adb monkey processes
        console.log('Cleaning up any lingering monkey processes...');
        try {
            await runCommand(`adb -s ${deviceId} shell pkill -f monkey`);
        } catch (err) {
            // This might fail if no processes exist, which is fine
            console.log('No lingering monkey processes found or unable to kill them');
        }
        
        // Ensure Wi-Fi is enabled as a final step
        console.log('Ensuring Wi-Fi is enabled before exit...');
        await ensureWiFiEnabled();
        
        console.log('All resources cleaned up. Exiting gracefully.');
        monkeyLogs('All resources cleaned up. Exiting gracefully.');
    } catch (error) {
        console.error('Error during cleanup:', error);
    }
    
    // Allow some time for final logging before exit
    setTimeout(() => {
        process.exit(exitStatus === 'FAILED' ? 1 : 0);
    }, 1000);
}

// Handle unexpected exits
process.on('SIGINT', () => cleanup('ABORTED'));
process.on('SIGTERM', () => cleanup('ABORTED'));
process.on('uncaughtException', async (err) => {
    console.error('Uncaught Exception:', err);
    await cleanup('FAILED');
});

async function mainLoop(durationInMinutes) {
    const startTime = Date.now(); // Record the start time
    const durationInMilliseconds = durationInMinutes * 60 * 1000; // Convert minutes to milliseconds
    const endTime = startTime + durationInMilliseconds; // Calculate the exact end time
    
    // Add a global flag to signal when the test should end
    let testShouldEnd = false;

    // Set the initial status to RUNNING
    await updateTestStatus('RUNNING');
    monkeyLogs(`Test started with runId: ${runId}`);
    monkeyLogs(`Test will end at: ${new Date(endTime).toISOString()}`);

    const isMonkeyStarted = await startMonkey(PACKAGE_NAME);
    
    // Poll CPU, Memory, Framerate
    const metricsIntervalId = setInterval(async () => {
        // Check global flag first
        if (testShouldEnd) {
            clearInterval(metricsIntervalId);
            return;
        }
        
        try {
            const combinedCommand = `
                adb -s ${deviceId} shell top -n 1 | grep ${PROCCESS_NAME} &&
                adb -s ${deviceId} shell dumpsys meminfo ${PACKAGE_NAME} &&
                adb -s ${deviceId} shell dumpsys gfxinfo ${PACKAGE_NAME} | grep -E 'Janky|Frames'
            `;
            const cpuOutput = await runCommand(combinedCommand, 'CPU , MEMORY and FRAMERATE');
            log(cpuOutput);

             // Extract CPU, memory, and frame rate from the output
             const cpu = extractCpu(cpuOutput);
             const { totalMemory, swapMemory } = extractMemory(cpuOutput);

             const frameRate = extractFrameRate(cpuOutput);
 
             console.log('CPU:', cpu);
             console.log('Total Memory:', totalMemory);
             console.log('Swap Memory:', swapMemory);
             console.log('Frame Rate:', frameRate);
     
             // Take a screenshot and get its path
             const screenshotPath = await takeScreenshot();
 
             // Send data to the backend
             await sendDataToBackend(runId, cpu, totalMemory, frameRate, screenshotPath);

        } catch (err) {
            console.error('Error running command:', err);
        }
    }, 1000);
    intervalIds.push(metricsIntervalId);

    // Every minute, make sure Wi-Fi is ON
    const wifiIntervalId = setInterval(() => {
        // Check global flag first
        if (testShouldEnd) {
            clearInterval(wifiIntervalId);
            return;
        }
        
        ensureWiFiEnabled();
    }, 20000);
    intervalIds.push(wifiIntervalId);

    // Start logcat and pass a callback for additional logging
    startLogcat(PACKAGE_NAME);

    // Create a single master timeout that will end the test
    const timeoutId = setTimeout(async () => {
        console.log(`Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
        monkeyLogs(`Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
        
        // Set the global flag to signal all intervals to stop
        testShouldEnd = true;
        
        // Then initiate cleanup
        await cleanup('PASSED');
    }, durationInMilliseconds);
    
    // Store the timeout ID for cleanup
    intervalIds.push(timeoutId);

    while (true) {
        try {
            const currentTime = Date.now();
            
            // Check if we've reached the end time
            if (currentTime >= endTime || testShouldEnd) {
                console.log(`Monkey Test Reached Configured Time: ${durationInMinutes} Minutes. Exiting...`);
                monkeyLogs(`Monkey Test Reached Configured Time: ${durationInMinutes} Minutes. Exiting...`);
                
                // Set the flag to signal other intervals
                testShouldEnd = true;
                
                await cleanup('PASSED'); // Mark as PASSED if we reach the full duration
                break; // Exit the loop (though cleanup will call process.exit)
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
            
            // Short delay to avoid excessive CPU usage
            await delay(1000);
        } catch (err) {
            console.error('Error:', err);
        }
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


function extractCpu(output) {
    // Extract CPU usage from the first line
    const match = output.match(/S\s+([\d.]+)\s+/); // Example: "S  24.2"
    return match ? `${match[1]}%` : 'N/A';
}

function extractMemory(output) {
    // Extract TOTAL memory usage from the "TOTAL" line in the MEMINFO section
    const totalMatch = output.match(/TOTAL:\s+(\d+)/); // Example: "TOTAL:   240565"
    const totalMemory = totalMatch ? `${(parseInt(totalMatch[1], 10) / 1024).toFixed(2)} MB` : 'N/A'; // Convert KB to MB

    // Extract TOTAL SWAP PSS from the "TOTAL SWAP PSS" line
    const swapMatch = output.match(/TOTAL SWAP PSS:\s+(\d+)/); // Example: "TOTAL SWAP PSS:    56148"
    const swapMemory = swapMatch ? `${(parseInt(swapMatch[1], 10) / 1024).toFixed(2)} MB` : 'N/A'; // Convert KB to MB

    return { totalMemory, swapMemory };
}

function extractFrameRate(output) {
    // Extract Janky frames percentage from the "Janky frames" line
    const match = output.match(/Janky frames:\s+\d+\s+\(([\d.]+)%\)/); // Example: "Janky frames: 3214 (18.11%)"
    return match ? `${match[1]}%` : 'N/A';
}

const axios = require('axios');

async function sendDataToBackend(runId, cpu, memory, frameRate, screenshotPath) {
    const data = {
        runId,
        cpu,
        memory,
        frameRate,
        screenshotPath,
        timestamp: new Date(),
    };

    try {
        await axios.post('http://localhost:5001/api/runs', data);
        console.log('Data sent to backend:', data);
    } catch (err) {
        console.error('Failed to send data to backend:', err.message);
    }
}

mainLoop(timeoutInMinutes);
 