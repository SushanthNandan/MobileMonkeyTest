const fs = require('fs');
const { runId } = require('./config'); // Import the global path

const logDir = `logs/${runId}`;
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir);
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
    monkeyStream.write(`🐒🍌🐒🍓🐒🍋🐒🍏 [${new Date().toLocaleTimeString()}] ${msg}`);
    console.log(`🐒🍌🐒🍓🐒🍋🐒🍏 [${new Date().toLocaleTimeString()}] ${msg}`);
}

module.exports = {
    log,monkeyLogs
};