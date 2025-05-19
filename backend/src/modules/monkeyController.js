const { execCmd } = require('./adbUtils');
const { log, monkeyLogs } = require('./logger');
const { delay } = require('./systemUtils');
const fs = require('fs');
const path = require('path');
const { loadAppConfig } = require('./appConfigLoader');

// Track if monkey is running
let isRunning = false;
let deviceId = null;

// Function to read monkey configuration for a specific product
const getMonkeyConfig = (product) => {
    try {
        const configPath = path.resolve(process.cwd(), `backend/src/config/monkey_config.json`);

        console.log('Monkey config path:', configPath);
        if (!fs.existsSync(configPath)) {
            console.error('Monkey configuration file not found');
            return {};
        }
        
        const monkeyConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        
        // Return product-specific config or default if not found
        return monkeyConfig[product] || monkeyConfig.default || {};
    } catch (error) {
        console.error('Error reading monkey configuration:', error);
        return {};
    }
};

// Function to build monkey command with product-specific configuration
const buildMonkeyCommand = (packageName, product,deviceId) => {
    // Get the configuration for the specified product or default
    const config = getMonkeyConfig(product || 'default');
    
    const eventCount = config['event-count'];
    // Build command options from configuration
    const options = Object.entries(config)
        .map(([key, value]) => {
            if(key === 'seed'){
                return `-s ${value}`;
            }else if(key === 'event-count'){
                return ;
            }else{
                return `--${key} ${value}`;
            }
        })
        .join(' ');
    
    return `adb -s ${deviceId} shell monkey -p ${packageName}  ${options} -v  -v ${eventCount}`;
};

async function startMonkey(packageName, product,deviceId) {
    log('Starting Monkey...');
    monkeyLogs('Starting Monkey...');
    
    try {
        if (isRunning) {
            log('Monkey is already running.');
            return false;
        }
        
        // Get device ID from environment or set by startSession
        deviceId = process.env.DEVICE_ID || deviceId;
        if (!deviceId) {
            log('No device ID set.');
            return false;
        }
        
        // Build command with product-specific configuration
        const cmd = buildMonkeyCommand(packageName, product.toLowerCase(),deviceId);
        log(`Running command: ${cmd}`);
        
        // Execute the monkey command
        await execCmd(cmd);
        
        isRunning = true;
        log('Monkey started.');
        return true;
    } catch (error) {
        log(`Error starting monkey: ${error.message}`);
        return false;
    }
}

async function stopMonkey() {
    log('Stopping Monkey...');
    monkeyLogs('Stopping Monkey...');
    
    try {
        // Get device ID from environment or set by startSession
        deviceId = process.env.DEVICE_ID || deviceId;
        if (!deviceId) {
            log('No device ID set.');
            return false;
        }
        
        await execCmd(`adb -s ${deviceId} shell pkill com.android.commands.monkey`);
        isRunning = false;
        log('Monkey stopped.');
        return true;
    } catch (error) {
        log(`Error stopping monkey: ${error.message}`);
        return false;
    }
}

async function pauseMonkey() {
    log('Pausing Monkey...');
    monkeyLogs('Pausing Monkey...');
    await execCmd(`adb -s ${deviceId} shell kill -STOP $(adb -s ${deviceId} shell ps -ef | grep monkey | awk '{print $2}')`);
}

async function resumeMonkey() {
    log('Resuming Monkey...');
    monkeyLogs('Resuming Monkey...');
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



