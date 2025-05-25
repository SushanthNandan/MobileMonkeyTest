const { execCmd,spawnCmd } = require('./adbUtils');
const { log, monkeyLogs } = require('./logger');
const { delay } = require('./systemUtils');
const fs = require('fs');
const path = require('path');

// Track if monkey is running
let isRunning = false;
let deviceId = null;

// Function to read monkey configuration for a specific product
const getMonkeyConfig = (product) => {
    try {
        const configPath = path.resolve(process.cwd(), `backend/src/config/monkey_config.json`);

        console.log('[MonkeyController] Monkey config path:', configPath);
        if (!fs.existsSync(configPath)) {
            console.error('[MonkeyController] Monkey configuration file not found');
            return {};
        }
        
        const monkeyConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        
        // Return product-specific config or default if not found
        return monkeyConfig[product] || monkeyConfig.default || {};
    } catch (error) {
        console.error('[MonkeyController] Error reading monkey configuration:', error);
        return {};
    }
};

// Function to build monkey command with product-specific configuration
const buildMonkeyCommand = (packageName, product,deviceId) => {
    // Get the configuration for the specified product or default
    const config = getMonkeyConfig(product || 'default');
    
 
    const args = ['-s', deviceId, 'shell', 'monkey'];

    if (packageName) {
        args.push('-p', packageName);
    }


    if (config['seed']) {
        args.push('-s', config['seed']);
    }


    if (config['throttle']) {
        args.push('--throttle', config['throttle']);
    }

    
    for (const [key, value] of Object.entries(config)) {
        if (key.startsWith('pct-')) {
            args.push(`--${key}`, value);
        }
    }

    if (config['event-count']) {
        args.push('-v -v', config['event-count']);
    }

    return args;
};

async function startMonkey(packageName, product,deviceId) {
    log('[MonkeyController] Starting Monkey...');
    monkeyLogs('[MonkeyController] Starting Monkey...');
    
    try {
        if (isRunning) {
            log('[MonkeyController] Monkey is already running.');
            return false;
        }
        
        // Get device ID from environment or set by startSession
        if (!deviceId) {
            log('[MonkeyController] No device ID set.');
            return false;
        }
        
        // Build command with product-specific configuration
        const cmd = buildMonkeyCommand(packageName, product.toLowerCase(),deviceId);
        monkeyLogs(`[MonkeyController] Running command: ${cmd}`);
        
        // Execute the monkey comman
        monkeyProcess = spawnCmd('adb', cmd);
        monkeyProcess.stdout.on('data', data => monkeyLogs(`[Monkey] ${data}`));
        
        isRunning = true;
        log('[MonkeyController] Monkey started.');
        return true;
    } catch (error) {
        log(`[MonkeyController] Error starting monkey: ${error.message}`);
        return false;
    }
}


async function stopMonkey(deviceId) {
    log('[MonkeyController] Stopping Monkey...');
    monkeyLogs('[MonkeyController] Stopping Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
    isRunning = false;
   // if (monkeyProcess) monkeyProcess.kill();
    await delay(30000);
}

async function pauseMonkey(deviceId) {
    log('[MonkeyController] Pausing Monkey...');
    monkeyLogs('[MonkeyController] Pausing Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill -STOP $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
}

async function resumeMonkey(deviceId) {
    log('[MonkeyController] Resuming Monkey...');
    monkeyLogs('[MonkeyController] Resuming Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill -CONT $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
}

// Set session device ID
function setDeviceId(id) {
    deviceId = id;
}

// Get current monkey status
function getStatus() {
    return {
        isRunning,
        deviceId
    };
}

module.exports = {
    startMonkey,
    stopMonkey,
    pauseMonkey,
    resumeMonkey,
    setDeviceId,
    getStatus
};



