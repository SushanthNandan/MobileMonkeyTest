const { takeScreenshot } = require('./modules/screenshotUtils');
const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey, stopMonkey } = require('./modules/monkeyController');
const { getCurrentScreen, getScreenLimits, attemptRecovery, updateTestStatus } = require('./modules/screenManager');
const { delay, ensureWiFiEnabled } = require('./modules/systemUtils');
const { log, monkeyLogs } = require('./modules/logger');
const { runCommand } = require('./modules/adbUtils');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, updateScreenTimer } = require('./modules/stateManager');
const { runId } = require('./modules/config');
const ApiService = require('./modules/apiService');

class MonkeyRunner {
    constructor() {
        const { appConfig, deviceId } = loadAppConfig();
        this.deviceId = deviceId;
        this.packageName = appConfig.packageName;
        this.activityName = appConfig.activityName;
        this.processName = appConfig.processName;
        this.intervalIds = [];
        this.isCleaningUp = false;
        this.testShouldEnd = false;
    }

    async initialize() {
        await updateTestStatus('RUNNING');
        monkeyLogs(`Test started with runId: ${runId}`);
        return await startMonkey(this.packageName);
    }

   
    // Setup monitoring intervals
    setupMonitoring() {
      
        // WiFi check interval
        const wifiIntervalId = setInterval(() => {
            if (this.testShouldEnd) {
                clearInterval(wifiIntervalId);
                return;
            }
            ensureWiFiEnabled();
        }, 20000);
        this.intervalIds.push(wifiIntervalId);

        // Start logcat monitoring
        startLogcat(this.packageName);
    }

    // Screen monitoring and recovery
    async monitorScreen() {
        console.log('Monitoring screen...');
        try {
            const currentScreen = await getCurrentScreen();
            if (currentScreen === 'CRASH') {
                await this.cleanup('FAILED');
                return;
            }
            const now = Date.now() / 1000;
            const screenTimers = getScreenTimers();

            if (!screenTimers[currentScreen]) {
                updateScreenTimer(currentScreen, now);
            }

            const elapsed = now - screenTimers[currentScreen];
            const limit = getScreenLimits()[currentScreen] || 0;

            monkeyLogs(`Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s out of ${limit}s`);

            if (limit > 0 && elapsed > limit) {
                await attemptRecovery(currentScreen);
                updateScreenTimer(currentScreen, Date.now() / 1000);
            }
        } catch (err) {
            console.error('Error in screen monitoring:', err);
        }
    }

    // Cleanup resources
    async cleanup(exitStatus = 'ABORTED') {

        console.log('Cleanup called...');

        this.testShouldEnd = true;
        
        const { deviceId } = loadAppConfig();
        this.deviceId = deviceId;
        
        if (this.isCleaningUp) {
            console.log('Cleanup already in progress...');
            return;
        }

        this.isCleaningUp = true;
        console.log('Starting cleanup process...');
        monkeyLogs('Starting cleanup process...');

        try {
            await updateTestStatus(exitStatus);
            // Clear intervals
            this.intervalIds.forEach(id => clearInterval(id));
        
            await stopMonkey();
            await stopLogcat();
            // Force stop app
         
            // Kill lingering processes
            await this.killLingeringProcesses();
            
            // Final WiFi check
            await ensureWiFiEnabled();

            console.log('All resources cleaned up. Exiting gracefully.');
            monkeyLogs('All resources cleaned up. Exiting gracefully.');
        } catch (error) {
            console.error('Error during cleanup:', error);
        }

        // Allow time for final logging
        setTimeout(() => {
            process.exit(exitStatus === 'FAILED' ? 1 : 0);
        }, 1000);
    }

    

    async killLingeringProcesses() {
        try {
            await runCommand(`adb -s ${this.deviceId} shell pkill -f monkey`);
        } catch (err) {
            console.log('No lingering monkey processes found or unable to kill them');
        }
    }

    // Main test execution
    async runTest(durationInMinutes) {
        const startTime = Date.now();
        const durationInMilliseconds = durationInMinutes * 60 * 1000;
        const endTime = startTime + durationInMilliseconds;

        monkeyLogs(`Test will end at: ${new Date(endTime).toISOString()}`);
        
        this.initialize();

        this.setupMonitoring();

        // Set timeout for test duration
        const timeoutId = setTimeout(async () => {
            console.log(`Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
            monkeyLogs(`Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
            this.testShouldEnd = true;
            await this.cleanup('PASSED');
        }, durationInMilliseconds);
        this.intervalIds.push(timeoutId);

        // Main monitoring loop
        while (!this.testShouldEnd) {            
            await this.monitorScreen();
            await delay(1000);
        }
    }
}

// Parse command line arguments
const args = process.argv.slice(2);
const timeoutArg = args.find(arg => arg.startsWith('--timeout='));
const timeoutInMinutes = timeoutArg ? parseInt(timeoutArg.split('=')[1], 10) : 1;

if (isNaN(timeoutInMinutes) || timeoutInMinutes <= 0) {
    console.error('Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    process.exit(1);
}

// Create and run the monkey runner
const runner = new MonkeyRunner();

// Setup error handlers
process.on('SIGINT', () => {
    console.log('Received SIGINT signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('SIGTERM', () => {
    console.log('Received SIGTERM signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('uncaughtException', async (err) => {
    console.error('Uncaught Exception:', err);
    runner.testShouldEnd = true;
    await runner.cleanup('FAILED');
});

// Start the test
runner.runTest(timeoutInMinutes);
 