const { execCmd } = require('./adbUtils');
const fs = require('fs');
const xml2js = require('xml2js');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const { resumeMonkey,pauseMonkey, stopMonkey, startMonkey } = require('./monkeyController');
const { loadAppConfig } = require('./appConfigLoader');
const { setScreenTimers, getScreenTimers } = require('./stateManager');
const { takeScreenshot } = require('./screenshotUtils');
const path = require('path');
const axios = require('axios'); // Make sure axios is available
const  ApiService  = require('./apiService');
const { runCommand } = require('./adbUtils');
const runIdStore = require('./runIdStore'); // Import runId store


const crashConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/crash.json'), 'utf8')); // Load crash.json

const Tesseract = require('tesseract.js');

const visitedDeeplinks = new Set(); // Track visited deep links in the current session

const deeplinkConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/deeplink_config.json'), 'utf8'));

// Load the app configuration
const { appConfig, deviceId, API_URL } = loadAppConfig();

const PACKAGE_NAME = appConfig.packageName;
const ACTIVITY_NAME = appConfig.activityName;
const PROCCESS_NAME = appConfig.processName;

const screenConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/screen_config.json'), 'utf8'));

// Get the normalized app name (e.g., "my11circle" or "rummycircle")
const getAppName = () => {
    if (!appConfig || !appConfig.name) {
        console.error('WARNING: App configuration or name is missing');
        return '';
    }
    return appConfig.name.toLowerCase().replace('-prod', '').replace('-stage', '');
};

const screenLimits = Object.fromEntries(
    Object.entries(screenConfig[getAppName()] || {}).map(([screen, config]) => [screen, config.timeout])
);

function getScreenLimits() {
    return screenLimits;
}


// Function to get screenshot path for a specific runId
const getScreenshotPath = (specifiedRunId = null) => {
    const currentRunId = specifiedRunId || _runId;
    if (!currentRunId) {
        console.warn('Warning: No runId available for screenshot path. This may cause issues.');
        return null;
    }
    
    const ssPath = path.resolve(process.cwd(), `../frontend/public/images/${currentRunId}`);
    
    // Ensure the screenshots directory exists
    if (!fs.existsSync(ssPath)) {
        fs.mkdirSync(ssPath, { recursive: true });
    }
    
    return ssPath;
};

async function attemptRecovery(currentScreen) {
    monkeyLogs('Attempting recovery...');
    monkeyLogs('Screen stuck. Resetting app...');
    console.warn('Screen stuck. Resetting app...');
    setScreenTimers({}); // Reset the screenTimers

    await stopMonkey();
    //await pauseMonkey();

    const appName = getAppName();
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

// Function to update test status in database
async function updateTestStatus(status, crashInfo = null) {
    try {
        // Get runId from crashInfo first (if provided), then from store
        const currentRunId = crashInfo?.runId || runIdStore.getCurrentRunId();
        
        // If we still don't have a runId, log an error but continue
        if (!currentRunId) {
            console.error('WARNING: No runId available for status update. This may cause tracking issues.');
            return; // Don't proceed without a runId
        }
        
        console.log(`Using runId for status update: ${currentRunId}`);
        
        // Make a copy of crashInfo to avoid modifying the original
        let processedCrashInfo = crashInfo ? {...crashInfo} : null;
        
        // Process crashInfo if it contains a recording path
        if (processedCrashInfo && processedCrashInfo.recordingPath) {
            // Check if it's an absolute path
            if (processedCrashInfo.recordingPath.startsWith('/')) {
                // Get just the filename (screen_recording.mp4)
                const filename = path.basename(processedCrashInfo.recordingPath);
                console.log(`Converted absolute recording path to filename: ${filename}`);
                processedCrashInfo.recordingPath = filename;
            }
        }
        
        const data = {
            runId: currentRunId,
            status,
            timestamp: new Date(),
            crashInfo: processedCrashInfo
        };
        
        // Get API URL from PORT environment variable
        const port = process.env.PORT || 5002;
        const apiUrl = `http://localhost:${port}`;
        console.log(`Updating test status to: ${status} for runId: ${currentRunId} at ${apiUrl}`);

        try {
            await axios.post(`${apiUrl}/api/test-status`, data);
            console.log(`Test status updated to ${status} successfully`);
        } catch (error) {
            console.error(`Failed to post status update to ${apiUrl}/api/test-status:`, error.message);
        }
        
        // Update runIdStore if we're completing a test
        if (['PASSED', 'FAILED', 'ABORTED', 'MONKEY_CRASHED'].includes(status)) {
            runIdStore.completeRun(currentRunId, status, {
                endTime: new Date().toISOString(),
                ...(processedCrashInfo ? { crashInfo: processedCrashInfo } : {})
            });
        }
    } catch (error) {
        console.error(`Failed to update test status for ${currentRunId}:`, error.message);
    }
}


async function sendDataToBackend(metrics) {
    try {
        const currentRunId = runIdStore.getCurrentRunId();
        if (!currentRunId) {
            console.error('WARNING: No runId available for metrics. Skipping metrics update.');
            return;
        }
        await ApiService.sendMetrics(currentRunId, metrics);
    } catch (err) {
        console.error(`Failed to send data to backend for runId ${runIdStore.getCurrentRunId()}:`, err.message);
    }
}


 // Extract metrics helpers
function extractCpu(output) {
    // Match CPU percentage regardless of process state (R or S)
    // This pattern looks for a percentage after the process state character
    const match = output.match(/[RS]\s+([\d.]+)\s+/);
    
    // Fallback match in case the process state format changes
    if (!match) {
        const fallbackMatch = output.match(/\s+([\d.]+)%\s+/);
        return fallbackMatch ? `${fallbackMatch[1]}%` : '0%';
    }
    
    return match ? `${match[1]}%` : '0%';
}

function extractMemory(output) {
    // Try multiple memory patterns for better reliability
    const memoryPatterns = [
        /TOTAL PSS:\s+(\d+)/,
        /TOTAL:\s+(\d+)/,
        /TOTAL\s+(\d+)\s+/
    ];
    
    let totalMemory = 0;
    for (const pattern of memoryPatterns) {
        const match = output.match(pattern);
        if (match && match[1]) {
            totalMemory = parseInt(match[1], 10);
            break;
        }
    }

    const swapMatch = output.match(/TOTAL SWAP PSS:\s+(\d+)/);
    
    return {
        memory: totalMemory ? `${(totalMemory / 1024).toFixed(2)} MB` : 'N/A',
        swapMemory: swapMatch ? `${(parseInt(swapMatch[1], 10) / 1024).toFixed(2)} MB` : 'N/A'
    };
}

function extractFrameRate(output) {
    const match = output.match(/Janky frames:\s+\d+\s+\(([\d.]+)%\)/);
    return match ? `${match[1]}%` : 'N/A';
}


// Performance metrics collection
async function collectMetrics(screenshotPath) {
    console.log('Collecting metrics...', deviceId);
    
    // Validate screenshot path
    if (!screenshotPath) {
        console.warn('No screenshot path provided to collectMetrics. Metrics will still be collected.');
    }
    
    try {
        // Ensure we have a current runId
        const currentRunId = runIdStore.getCurrentRunId();
        if (!currentRunId) {
            console.error('ERROR: No runId available for collectMetrics. Metrics will not be tracked correctly.');
            return null;
        }
        
        const combinedCommand = `
            adb -s ${deviceId} shell top -n 1 | grep ${PROCCESS_NAME} &&
            adb -s ${deviceId} shell dumpsys meminfo ${PACKAGE_NAME} &&
            adb -s ${deviceId} shell dumpsys gfxinfo ${PACKAGE_NAME} | grep -E 'Janky|Frames'
        `;
        console.log('Combined command:', combinedCommand);
        const output = await runCommand(combinedCommand, 'CPU, MEMORY and FRAMERATE');
        log(output);
        
        const cpu = extractCpu(output);
        const memory = extractMemory(output);
        const frameRate = extractFrameRate(output);
       
        const metrics = {
            cpu: cpu,
            ...memory,
            frameRate: frameRate,
            screenshotPath: screenshotPath || 'no-screenshot-path',
            runId: currentRunId
        };
        
        await sendDataToBackend(metrics);
        return metrics;
    } catch (err) {
        console.error('Error collecting metrics:', err);
        return {
            cpu: '0%',
            memory: 'N/A',
            frameRate: 'N/A',
            error: err.message
        };
    }
}


async function getCurrentScreen() {
    try {
        monkeyLogs('Getting current screen...');
        
        // Get the current runId
        const currentRunId = runIdStore.getCurrentRunId();
        if (!currentRunId) {
            console.error('ERROR: No runId available for getCurrentScreen. Cannot analyze screen.');
            return 'Unknown';
        }
        
        // Take screenshot and collect metrics
        const filename = await takeScreenshot();
        const metrics = await collectMetrics(filename);
        
        // Get the absolute path to the saved screenshot
        const screenshotDir = path.resolve(process.cwd(), `frontend/public/images/${currentRunId}`);
        const imagePath = path.join(screenshotDir, path.basename(filename)); // Fix the path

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
    const appName = getAppName();
    const crashKeywords = crashConfig[appName] || []; // Get crash keywords for the product
    console.log('Crash Keywords:', crashKeywords);

    // Check if detected text contains any crash keywords
    if (crashKeywords.some(keyword => detectedText.includes(keyword))) {
        console.warn('⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔⛔ Crash detected. ❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌');
        log('⛔ Crash detected. ❌');
        monkeyLogs('⛔ Crash detected. ❌');
        // Save the crash screenshot with a special name
        const crashScreenshotPath = path.join(getScreenshotPath(currentRunId), `crash_${Date.now()}.png`);
        fs.copyFileSync(imagePath, crashScreenshotPath);
        
        // Update test status in database - FAILED due to crash
        const crashInfo = {
            screen: 'Crash Screen',
            crashText: detectedText,
            detectedKeywords: crashKeywords.filter(keyword => detectedText.includes(keyword)),
            screenshotPath: crashScreenshotPath
        };
        await updateTestStatus('FAILED', crashInfo);
       
        return 'CRASH';

    }
     
    const productScreenConfig = screenConfig[appName] || {}; // Get screen config for the product
    console.log(`Product Screen Config: ${appName}`, productScreenConfig);
    // Check if the detected text matches any screen configuration keywords
    for (const [screen, config] of Object.entries(productScreenConfig)) {
        if (config.keywords.some(keyword => detectedText.includes(keyword))) {
            console.warn(`Current Screen: ${screen}`);
            return screen;
        }
    }

    console.error('Unknown Screen: If you want to configure this screen, do it using api call /api/screen_config or refer README.md for more details.');
    return 'Unknown';
    
    } catch (error) {
        console.error(`Error in getCurrentScreen: ${error.message}`);
        monkeyLogs(`Error in screen detection: ${error.message}`);
        return 'Error';
    }
}

module.exports = {
    getCurrentScreen,
    attemptRecovery,
    getScreenLimits,
    updateTestStatus
};