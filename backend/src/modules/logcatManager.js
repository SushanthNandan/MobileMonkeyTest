const { spawn } = require('child_process');
const { log } = require('./logger'); // Assuming logger.js exists
 
let logcatProcess = null;

function startLogcat(packageName, maxAttempts = 10, retryIntervalMs = 1000, deviceId) {
    log(`Starting logcat for package: ${packageName}...`);
    let attempts = 0;
    
    function attemptGetPid() {
        attempts++;
        log(`Attempt ${attempts}/${maxAttempts} to get PID for ${packageName} , deviceId: ${deviceId}`);
        
        const pidCommand = spawn('adb', ['-s', deviceId, 'shell', 'pidof', packageName]);
        
        pidCommand.stdout.on('data', (data) => {
            const pid = data.toString().trim();
            if (!pid) {
                log(`No PID found for package: ${packageName}`);
                retryOrGiveUp();
                return;
            }
            
            log(`PID for ${packageName}: ${pid}`);
            
            // Process found, start logcat with the PID
            logcatProcess = spawn('adb', ['-s', deviceId, 'logcat', `--pid=${pid}`]);
            
            logcatProcess.stdout.on('data', (logData) => {
                const logString = logData.toString();
                if (/exception|error|fatal/i.test(logString)) {
                    log(`[LOGCAT] ${logString}`);
                }
            });
            
            logcatProcess.on('close', (code) => {
                log(`Logcat process exited with code ${code}`);
            });
        });
        
        pidCommand.stderr.on('data', (data) => {
            log(`Error getting PID for ${packageName}: ${data.toString()}`);
            retryOrGiveUp();
        });
        
        pidCommand.on('close', (code) => {
            if (code !== 0) {
                log(`PID command exited with code ${code}`);
                retryOrGiveUp();
            }
        });
    }
    
    function retryOrGiveUp() {
        if (attempts < maxAttempts) {
            log(`Retrying in ${retryIntervalMs}ms...`);
            setTimeout(attemptGetPid, retryIntervalMs);
        } else {
            log(`Failed to get PID for ${packageName} after ${maxAttempts} attempts`);
            // You can emit an event or callback here to signal failure
        }
    }
    
    // Start the first attempt
    attemptGetPid();
}


function stopLogcat() {
    if (logcatProcess) {
        log('Stopping logcat...');
        logcatProcess.kill();
        logcatProcess = null;
    }
}



module.exports = {
    startLogcat,
    stopLogcat
};