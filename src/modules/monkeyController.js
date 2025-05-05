const { execCmd ,spawnCmd} = require('./adbUtils');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const fs = require('fs');
const path = require('path');
const { loadAppConfig } = require('./appConfigLoader');
const {  deviceId } = loadAppConfig();

let monkeyProcess = null;


function buildMonkeyCommand(configFile, packageName) {

    const config = JSON.parse(fs.readFileSync(path.join(__dirname, `../config/${configFile}`), 'utf8'));

    const args = ['-s', deviceId, 'shell', 'monkey'];

    if (packageName) {
        args.push('-p', packageName);
    }

    if (config['event-count']) {
        args.push('-v', config['event-count']);
    }

    if (config.seed) {
        args.push('-s', config.seed);
    }

    if (config.throttle) {
        args.push('--throttle', config.throttle);
    }

    for (const [key, value] of Object.entries(config)) {
        if (key.startsWith('pct-')) {
            args.push(`--${key}`, value);
        }
    }

    //Other Config apart from json file
    args.push('--hprof');

    return args;
}

async function startMonkey(packageName) {
    log('Starting Monkey...');
    monkeyLogs('Starting Monkey... picking config from monkey_config.json');
    const monkeyArgs = buildMonkeyCommand('monkey_config.json', packageName);
    monkeyLogs(`Running command: adb ${monkeyArgs.join(' ')}`);
    monkeyProcess = spawnCmd('adb', monkeyArgs);
    monkeyProcess.stdout.on('data', data => monkeyLogs(`[Monkey] ${data}`));
    
    // When the monkey process exits, also exit the Node.js process
    // This ensures the whole application stops when monkey terminates
    monkeyProcess.on('close', async code => {
        log(`🐒 Monkey exited with code ${code}`);
        monkeyLogs(`🐒 Monkey exited with code ${code}`);
        
        // Allow time for cleanup if we're already in cleanup
        try {
            // Import required modules without creating circular dependencies
            const { updateTestStatus } = require('./screenManager');
            
            // If code is 0, it exited normally, otherwise it's an error
            if (code === 0 || code === 143) {
                await updateTestStatus('PASSED');
            } else {
                await updateTestStatus('FAILED');
            }
            
            log(`Monkey process has terminated. Exiting application.`);
            
            // Give some time for the status update to complete before exiting
            setTimeout(() => {
                process.exit(code);
            }, 1000);
        } catch (error) {
            log(`Error during exit: ${error.message}`);
            process.exit(1);
        }
    });
    
    await delay(10000);
    return true;
}

async function pauseMonkey() {
    log('Pausing Monkey...');
    monkeyLogs('Pausing Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill -STOP $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
    await delay(60000);
}

async function resumeMonkey() {
    log('Resuming Monkey...');
    monkeyLogs('Resuming Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill -CONT $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
}


async function stopMonkey() {
    log('Stopping Monkey...');
    monkeyLogs('Stopping Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
   // if (monkeyProcess) monkeyProcess.kill();
    await delay(30000);
}

module.exports = {
    startMonkey,
    stopMonkey,
    pauseMonkey,
    resumeMonkey
};



