const { spawn } = require('child_process');
const fs = require('fs');
const { log } = require('./logger'); // Assuming logger.js exists
const { monkeyLogs } = require('./logger'); // Assuming monkeyLogs is part of logger.js
const { SS_PATH } = require('./config'); // Import the global path
const { loadAppConfig } = require('./appConfigLoader');


// Load the app configuration
const {  deviceId } = loadAppConfig();

let ssFlag = true;

function takeScreenshot() {
    return new Promise((resolve, reject) => {
        if (ssFlag) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `${SS_PATH}/screen_${timestamp}.png`;
            const adb = spawn('adb', ['-s', deviceId,'exec-out', 'screencap', '-p']);
            const output = [];

            adb.stdout.on('data', (chunk) => {
                output.push(chunk);
            });

            adb.stdout.on('end', () => {
                const buffer = Buffer.concat(output);
                fs.writeFileSync(filename, buffer);
                log(`📸 Screenshot saved: ${filename}`);
                monkeyLogs(`📸 Screenshot saved: ${filename}`);
                resolve(filename); // Resolve the promise with the filename
            });

            adb.stderr.on('data', (data) => {
                console.error(`Screenshot error: ${data}`);
                reject(new Error(`Screenshot error: ${data}`)); // Reject the promise on error
            });
        } else {
            resolve(null); // Resolve with null if screenshots are disabled
        }
    });
}

// Function to set the screenshot flag dynamically
function setScreenshotFlag(flag) {
    ssFlag = flag;
    log(`Screenshot flag set to: ${flag}`);
}

module.exports = {
    takeScreenshot,
    setScreenshotFlag
};