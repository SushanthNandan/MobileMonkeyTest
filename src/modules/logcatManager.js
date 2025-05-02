const { spawn } = require('child_process');
const { log } = require('./logger'); // Assuming logger.js exists
const { deviceId } = require('./appConfigLoader');

let logcatProcess = null;

function startLogcat(packageName) {
    log(`Starting logcat for package: ${packageName}...`);

    // Get the PID of the app
    const pidCommand = spawn('adb', ['-s', deviceId, 'shell', 'pidof', packageName]);

    pidCommand.stdout.on('data', (data) => {
        const pid = data.toString().trim();
        if (!pid) {
            log(`No PID found for package: ${packageName}`);
            return;
        }

        log(`PID for ${packageName}: ${pid}`);

        // Start logcat with the PID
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
    });

    pidCommand.on('close', (code) => {
        if (code !== 0) {
            log(`PID command exited with code ${code}`);
        }
    });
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