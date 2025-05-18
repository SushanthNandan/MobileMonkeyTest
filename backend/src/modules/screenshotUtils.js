const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { log } = require('./logger'); // Assuming logger.js exists
const { monkeyLogs } = require('./logger'); // Assuming monkeyLogs is part of logger.js
const { loadAppConfig } = require('./appConfigLoader');
const runIdStore = require('./runIdStore'); // Import runIdStore to get current runId


// Load the app configuration
const { deviceId } = loadAppConfig();


function takeScreenshot() {
    return new Promise((resolve, reject) => {
        try {
            // Get the current runId from store
            const currentRunId = runIdStore.getCurrentRunId();
            if (!currentRunId) {
                return reject(new Error('No runId available for screenshot. Cannot save screenshot.'));
            }
            
            // Create a valid screenshot path using the current runId
            const screenshotDir = path.resolve(process.cwd(), `../frontend/public/images/${currentRunId}`);
            
            // Ensure the directory exists
            if (!fs.existsSync(screenshotDir)) {
                fs.mkdirSync(screenshotDir, { recursive: true });
            }
            
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `${screenshotDir}/screen_${timestamp}.png`;
            
            console.log(`Taking screenshot to ${filename}`);
            const adb = spawn('adb', ['-s', deviceId,'exec-out', 'screencap', '-p']);
            const output = [];

            adb.stdout.on('data', (chunk) => {
                output.push(chunk);
            });

            adb.stdout.on('end', () => {
                try {
                    const buffer = Buffer.concat(output);
                    fs.writeFileSync(filename, buffer);
                    log(`📸 Screenshot saved: ${filename}`);
                    monkeyLogs(`📸 Screenshot saved: ${filename}`);
                    resolve(filename); // Resolve the promise with the filename
                } catch (error) {
                    console.error(`Error saving screenshot: ${error.message}`);
                    reject(error);
                }
            });

            adb.stderr.on('data', (data) => {
                console.error(`Screenshot error: ${data}`);
                reject(new Error(`Screenshot error: ${data}`)); // Reject the promise on error
            });
            
            adb.on('error', (error) => {
                console.error(`ADB error: ${error.message}`);
                reject(error);
            });
        } catch (error) {
            console.error(`Error in takeScreenshot: ${error.message}`);
            reject(error);
        }
    });
}

 

module.exports = {
    takeScreenshot
};