const { takeScreenshot } = require('./modules/screenshotUtils');
const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey, stopMonkey } = require('./modules/monkeyController');
const { getCurrentScreen, getScreenLimits, attemptRecovery, updateTestStatus } = require('./modules/screenManager');
const { delay, ensureWiFiEnabled } = require('./modules/systemUtils');
const { log, monkeyLogs } = require('./modules/logger');
const { runCommand } = require('./modules/adbUtils');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, updateScreenTimer } = require('./modules/stateManager');
const runIdStore = require('./modules/runIdStore');
const screenRecorder = require('./modules/screenRecorder');
const axios = require('axios');
const appModule = require('./modules/appModule');
const monkeyModule = require('./modules/monkeyModule');

class MonkeyRunner {
    constructor() {
        const { appConfig, deviceId } = loadAppConfig();
        this.deviceId = deviceId;
        this.packageName = appConfig.packageName;
        this.activityName = appConfig.activityName;
        // Derive process name from package name if not provided in the config
        this.processName = appConfig.processName || appConfig.packageName.split('.').slice(0, 2).join('.');
        this.intervalIds = [];
        this.isCleaningUp = false;
        this.testShouldEnd = false;
        this.recordingPath = null;
    }

    async initialize() {
        // Get the current runId from the store
        const currentRunId = runIdStore.getCurrentRunId();
        
        if (!currentRunId) {
            console.error('WARNING: No runId available. Test status updates may not work correctly.');
            return false;
        }
        
        // Make sure logger is initialized with the current runId
        const { initLogger } = require('./modules/logger');
        initLogger();
        
        await updateTestStatus('RUNNING', { runId: currentRunId });
        monkeyLogs(`Test started with runId: ${currentRunId}`);
        
        // Update run info
        runIdStore.trackRun(currentRunId, {
            packageName: this.packageName,
            deviceId: this.deviceId,
            startTime: new Date().toISOString()
        });
        
        // Start screen recording
        try {
            const isRecordingSupported = await screenRecorder.isScreenRecordSupported(this.deviceId);
            if (isRecordingSupported) {
                monkeyLogs(`Starting screen recording for test run ${currentRunId}`);
                this.recordingPath = await screenRecorder.startRecording(this.deviceId, currentRunId);
                monkeyLogs(`Recording to: ${this.recordingPath}`);
                
                // Update status with recording info
                await updateTestStatus('MONKEY_RUNNING', { 
                    recordingPath: this.recordingPath
                });
            } else {
                monkeyLogs(`Screen recording not supported for device ${this.deviceId}`);
            }
        } catch (error) {
            monkeyLogs(`Error starting screen recording: ${error.message}`);
            // Continue with test even if recording fails
        }
        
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
        startLogcat(this.packageName, 100, 2000, this.deviceId);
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
            // Get current runId from store (in case the imported one is lost)
            const currentRunId = runIdStore.getCurrentRunId();
            
            if (!currentRunId) {
                console.error('ERROR: No runId available during cleanup. Status updates will fail.');
                process.exit(1);
                return;
            }
            
            monkeyLogs(`Cleaning up for runId: ${currentRunId}`);
            
            // Capture the runId in local scope to ensure it's available throughout cleanup
            const capturedRunId = currentRunId;
            
            // Stop screen recording if it was started
            if (this.recordingPath) {
                try {
                    monkeyLogs(`Stopping screen recording for device ${this.deviceId}`);
                    const finalRecordingPath = await screenRecorder.stopRecording(this.deviceId);
                    if (finalRecordingPath) {
                        monkeyLogs(`Screen recording saved to: ${finalRecordingPath}`);
                        // Update status with final recording path
                        await updateTestStatus(exitStatus, { 
                            recordingPath: finalRecordingPath,
                            runId: capturedRunId
                        });
                    }
                } catch (error) {
                    monkeyLogs(`Error stopping screen recording: ${error.message}`);
                    // Continue cleanup even if recording stop fails
                }
            } else {
                await updateTestStatus(exitStatus, { runId: capturedRunId });
            }

            // Clear intervals
            this.intervalIds.forEach(id => clearInterval(id));
        
            await stopMonkey();
            await stopLogcat();
            
            // Clean up logger
            const { cleanup: cleanupLogger } = require('./modules/logger');
            cleanupLogger();
          
            // Final WiFi check
            await ensureWiFiEnabled();

            // Mark the run as complete but keep the runId available
            runIdStore.completeRun(capturedRunId, exitStatus, {
                endTime: new Date().toISOString()
            });

            console.log('All resources cleaned up. Exiting gracefully.');
            monkeyLogs('All resources cleaned up. Exiting gracefully.');
            
            // Now that we're completely done, finalize the run and clear the runId
            runIdStore.finalizeRun(capturedRunId);
        } catch (error) {
            console.error('Error during cleanup:', error);
            // Try to get runId again in case of error
            const errorRunId = runIdStore.getCurrentRunId();
            if (errorRunId) {
                runIdStore.completeRun(errorRunId, 'ERROR', {
                    endTime: new Date().toISOString(),
                    error: error.message
                });
                runIdStore.finalizeRun(errorRunId);
            }
        }

        // Allow time for final logging
        setTimeout(() => {
            process.exit(exitStatus === 'FAILED' ? 1 : 0);
        }, 1000);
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

// Get custom runId from command line if provided
const runIdArg = args.find(arg => arg.startsWith('--run-id='));
const customRunId = runIdArg ? runIdArg.split('=')[1] : null;

// Get device ID from command line arguments
const deviceIdArg = args.find(arg => arg.startsWith('--device-id='));
const deviceIdFromArgs = deviceIdArg ? deviceIdArg.split('=')[1] : null;

// Get product parameter for monkey configuration
const productArg = args.find(arg => arg.startsWith('--product='));
const productFromArgs = productArg ? productArg.split('=')[1] : 'default';

// If a custom runId is provided, use it and update the store
if (customRunId) {
    console.log(`Using custom runId from frontend: ${customRunId}`);
    runIdStore.setCurrentRunId(customRunId);
    runIdStore.persistCurrentRunId();
}

// Display usage information if needed
if (args.includes('--help')) {
    console.log(`
Usage: node monkey_runner.js [options]

Options:
  --app=<app-name>            Specify which app configuration to use
  --device-id=<device-id>     Specify the Android device ID to test on
  --APK_NAME=<path-to-apk>    Specify the APK file to install
  --timeout=<minutes>         Specify test duration in minutes (default: 1)
  --api-url=<url>             Specify backend API URL (default: http://localhost:5001)
  --run-id=<id>               Specify a custom run ID for this test (generated by frontend)
  --help                      Display this help message
`);
    process.exit(0);
}

if (isNaN(timeoutInMinutes) || timeoutInMinutes <= 0) {
    console.error('Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    monkeyLogs('Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    process.exit(1);
}

// Create and run the monkey runner
const runner = new MonkeyRunner();

// Setup error handlers
process.on('SIGINT', () => {
    console.log('Received SIGINT signal, setting end flag...');
    monkeyLogs('Received SIGINT signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('SIGTERM', () => {
    console.log('Received SIGTERM signal, setting end flag...');
    monkeyLogs('Received SIGTERM signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('uncaughtException', async (err) => {
    console.error('Uncaught Exception:', err);
    monkeyLogs('Uncaught Exception:', err);
    runner.testShouldEnd = true;
    await runner.cleanup('FAILED');
});

// Start the test
runner.runTest(timeoutInMinutes);

// Function to run monkey testing
async function runMonkeyTest() {
    try {
        console.log('Starting monkey test...');

        // Get app name from app config or package name if not available
        const appName = appConfig.appName || packageName;
        
        // Set current activity to the main activity from app config
        await appModule.setCurrentActivity(appConfig.mainActivity);
        
        // Run monkey with product-specific configuration
        await monkeyModule.startMonkey(packageName, productFromArgs);
        
        // Update test status to running
        await axios.post(`${API_URL}/api/test-status`, {
            runId: runIdStore.getCurrentRunId(),
            status: 'MONKEY_RUNNING',
            timestamp: new Date(),
            crashInfo: null
        });
        
        // ... existing code ...
    } catch (error) {
        console.error('Error running monkey test:', error);
        
        // ... existing code ...
    }
}
 