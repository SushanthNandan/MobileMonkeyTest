const fs = require('fs');
const path = require('path');

// Store stream and directory variables
let logDir = null;
let stream = null;
let monkeyStream = null;
let isInitialized = false;

// Helper function to get timestamp
const timestamp = () => new Date().toISOString().replace(/[:.]/g, '-');

/**
 * Initialize logger with the current runId
 * Create log directories and streams
 */
function initLogger(currentRunId) {
    try {
         
        if (!currentRunId) {
            console.warn('[Logger] WARNING: No runId available for logger initialization. Logs will only go to console.');
            return false;
        }
        
        console.log(`[Logger] Initializing logger for runId: ${currentRunId}`);
        
        // Resolve the logs directory
        const projectRoot = path.resolve(process.cwd());
        logDir = path.join(projectRoot, `logs/${currentRunId}`);
        
        // Ensure the directory exists
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
        
        // Create the log files and streams
        const logFile = `${logDir}/device_log_${timestamp()}.txt`;
        const monkeyLogFile = `${logDir}/monkey_log_${timestamp()}.txt`;
        
        // Close existing streams if they exist
        if (stream) stream.end();
        if (monkeyStream) monkeyStream.end();
        
        // Create new streams
        stream = fs.createWriteStream(logFile, { flags: 'a' });
        monkeyStream = fs.createWriteStream(monkeyLogFile, { flags: 'a' });
        
        isInitialized = true;
        console.log(`[Logger] Initialized with files: ${logFile} and ${monkeyLogFile}`);
        
        return true;
    } catch (error) {
        console.error(`[Logger] Error initializing logger: ${error.message}`);
        return false;
    }
}

/**
 * Standard log function 
 */
function log(line) {
    const time = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).replace(' ', 'T');

    // Log to file if available
    if (stream) {
        stream.write(`[${time}] ${line}\n`);
    }
    
    // Always log to console
   //console.log(`[${time}] ${line}`);
}

/**
 * Monkey-specific log function
 */
function monkeyLogs(msg) {

    const formattedMsg = `🐒🍌🐒🍓🐒🍋🐒🍏 [${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).replace(' ', 'T')}] ${msg}`;
    
    // Log to file if available
    if (monkeyStream) {
        monkeyStream.write(`${formattedMsg}\n`);
    }
    
    // Always log to console
    console.log(`${formattedMsg}`);
}

// Cleanup function to close streams
function cleanup() {
    if (stream) {
        stream.end();
        stream = null;
    }
    
    if (monkeyStream) {
        monkeyStream.end();
        monkeyStream = null;
    }
    
    isInitialized = false;
}

module.exports = {
    log,
    monkeyLogs,
    initLogger,
    cleanup
};