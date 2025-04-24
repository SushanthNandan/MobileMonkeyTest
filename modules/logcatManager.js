const { spawn } = require('child_process');
const { log } = require('./logger'); // Assuming logger.js exists

let logcatProcess = null;

function startLogcat() {
    log('Starting logcat...');
    logcatProcess = spawn('adb', ['logcat']);

    logcatProcess.stdout.on('data', (data) => {
        const logData = data.toString();
        if (/exception|error|fatal/i.test(logData)) {
            log(`[LOGCAT] ${logData}`);
        }
    });

    logcatProcess.stderr.on('data', (data) => {
        const logData = data.toString();
        if (/exception|error|fatal/i.test(logData)) {
            log(`[LOGCAT] ${logData}`);
       }
    });

    logcatProcess.on('close', (code) => {
        log(`Logcat process exited with code ${code}`);
    });


     // Cleanup on exit
     logcatProcess.on('SIGINT', () => {
        stopLogcat();
        log('📦 Stopped logging.');
        stream.end();
        logcatProcess.exit();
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