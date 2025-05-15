const fs = require('fs');
const { runId } = require('./config'); // Import the global path
const path = require('path');

// Resolve the logs directory relative to the project root
const projectRoot = path.resolve(process.cwd(), '..'); // Move up one level to the project root
const logDir = path.join(projectRoot, `logs/${runId}`); // Append logs and runId to the project root

// Ensure the parent logs directory exists
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true }); // Create the logs/runId directory if it doesn't exist
}

const timestamp = () => new Date().toISOString().replace(/[:.]/g, '-');
const logFile = `${logDir}/device_log_${timestamp()}.txt`;
const stream = fs.createWriteStream(logFile, { flags: 'a' });

const monkeyLogFile = `${logDir}/monkey_log_${timestamp()}.txt`;
const monkeyStream = fs.createWriteStream(monkeyLogFile, { flags: 'a' });


function log(label, stdout) {
    const time = new Date().toISOString();
    stream.write(`[${time}] [${label}] ${stdout}\n`);
    console.log(`[${time}] ${line}`);
}



function log(line) {
    const time = new Date().toISOString();
    stream.write(`[${time}] ${line}\n`);
    //console.log(`[${time}] ${line}`);
}

function monkeyLogs(msg) {
    monkeyStream.write(`🐒🍌🐒🍓🐒🍋🐒🍏 [${new Date().toLocaleTimeString()}] ${msg} \n`);
    console.log(`🐒🍌🐒🍓🐒🍋🐒🍏 [${new Date().toLocaleTimeString()}] ${msg} \n`);
}

module.exports = {
    log,monkeyLogs
};