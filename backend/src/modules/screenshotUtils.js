const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { log, monkeyLogs } = require('./logger'); // Assuming logger.js exists
 


function takeScreenshot(currentRunId,deviceId) {
    return new Promise((resolve, reject) => {
        try {
            // Get the current runId from store
            if (!currentRunId) {
                return reject(new Error('[ScreenshotUtils] No runId available for screenshot. Cannot save screenshot.'));
            }

            if (!deviceId) {
                return reject(new Error('[ScreenshotUtils] No deviceId available for screenshot. Cannot save screenshot.'));
            }
            
            // Create a valid screenshot path using the current runId
            const screenshotDir = path.resolve(process.cwd(), `frontend/public/images/${currentRunId}`);
            
            // Ensure the directory exists
            if (!fs.existsSync(screenshotDir)) {
                fs.mkdirSync(screenshotDir, { recursive: true });
            }
            
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `${screenshotDir}/screen_${timestamp}.png`;
            
            console.log(`[ScreenshotUtils] Taking screenshot to ${filename}`);
            const adb = spawn('adb', ['-s', deviceId,'exec-out', 'screencap', '-p']);
            const output = [];

            adb.stdout.on('data', (chunk) => {
                output.push(chunk);
            });

            adb.stdout.on('end', () => {
                try {
                    const buffer = Buffer.concat(output);
                    fs.writeFileSync(filename, buffer);
                    log(`[ScreenshotUtils] Screenshot saved: ${filename}`);
                    monkeyLogs(`[ScreenshotUtils] Screenshot saved: ${filename}`);
                    resolve(filename); // Resolve the promise with the filename
                } catch (error) {
                    console.error(`[ScreenshotUtils] Error saving screenshot: ${error.message}`);
                    reject(error);
                }
            });

            adb.stderr.on('data', (data) => {
                console.error(`[ScreenshotUtils] Screenshot error: ${data}`);
                reject(new Error(`[ScreenshotUtils] Screenshot error: ${data}`)); // Reject the promise on error
            });
            
            adb.on('error', (error) => {
                console.error(`[ScreenshotUtils] ADB error: ${error.message}`);
                reject(error);
            });
        } catch (error) {
            console.error(`[ScreenshotUtils] Error in takeScreenshot: ${error.message}`);
            reject(error);
        }
    });
}

 

module.exports = {
    takeScreenshot
};