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
const { SS_PATH, runId, API_URL } = require('./config'); // Import the global path and API_URL

const crashConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/crash.json'), 'utf8')); // Load crash.json

const Tesseract = require('tesseract.js');

const visitedDeeplinks = new Set(); // Track visited deep links in the current session

const deeplinkConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/deeplink_config.json'), 'utf8'));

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

// Function to update test status in database
async function updateTestStatus(status, crashInfo = null) {
    try {
        
        // Process crashInfo if it contains a recording path
        if (crashInfo && crashInfo.recordingPath) {
            // Check if it's an absolute path
            if (crashInfo.recordingPath.startsWith('/')) {
                // Get just the filename (screen_recording.mp4)
                const filename = path.basename(crashInfo.recordingPath);
                console.log(`Converted absolute recording path to filename: ${filename}`);
                crashInfo.recordingPath = filename;
            }
        }
        
        const data = {
            runId,
            status,
            timestamp: new Date(),
            crashInfo
        };
        const apiUrl = process.env.REACT_APP_API_URL || 'WRONG_URL';
        console.log(`Updating test status to: ${status} ${apiUrl}`);

        await axios.post(`${apiUrl}/api/test-status`, data);
        console.log(`Test status updated to ${status} successfully`);
    } catch (error) {
        console.error(`Failed to update test status for ${API_URL}:`, error.message);
    }
}


async function sendDataToBackend(metrics) {
    try {
        await ApiService.sendMetrics(runId, metrics);
    } catch (err) {
        console.error('Failed to send data to backend:', err.message);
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
    const totalMatch = output.match(/TOTAL PSS:\s+(\d+)/);
    const swapMatch = output.match(/TOTAL SWAP PSS:\s+(\d+)/);
    
    return {
        memory: totalMatch ? `${(parseInt(totalMatch[1], 10) / 1024).toFixed(2)} MB` : 'N/A',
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
    try {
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
            screenshotPath: screenshotPath
        };
        await sendDataToBackend(metrics);
        return metrics;
    } catch (err) {
        console.error('Error collecting metrics:', err);
        return null;
    }
}


async function getCurrentScreen() {
 
    monkeyLogs('Getting current screen...');
    const filename = await takeScreenshot();
    const metrics = await collectMetrics(filename);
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
        // Save the crash screenshot with a special name
        const crashScreenshotPath = path.join(SS_PATH, `crash_${Date.now()}.png`);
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
    getScreenLimits,
    updateTestStatus
};