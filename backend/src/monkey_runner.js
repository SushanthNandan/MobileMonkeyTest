const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey, stopMonkey } = require('./modules/monkeyController');
const { getCurrentScreen, getScreenLimits, attemptRecovery, updateTestStatus } = require('./modules/screenManager');
const { delay, ensureWiFiEnabled } = require('./modules/systemUtils');
const {  monkeyLogs } = require('./modules/logger');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, updateScreenTimer } = require('./modules/stateManager');
const runIdStore = require('./modules/runIdStore');
const screenRecorder = require('./modules/screenRecorder');
const { runCommand } = require('./modules/adbUtils');
const exceptionService = require('./services/exceptionService');
const path = require('path');

// At the top of monkey_runner.js
const mongoose = require('mongoose');

const DB_NAME = process.env.DB_NAME ;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';


// MongoDB connection - use different database for each instance
mongoose.connect(`${MONGODB_URI}/${DB_NAME}`)
    .then(() => console.log(`MongoDB connected to database: ${DB_NAME} ${MONGODB_URI}`))
    .catch(err => console.error('MongoDB connection error:', err));



class MonkeyRunner {
    constructor() {
        const { appConfig, deviceId } = loadAppConfig();
        this.deviceId = deviceId;
        this.packageName = appConfig.packageName;
        this.activityName = appConfig.activityName;
        this.product = appConfig.product;
        this.appName = appConfig.name.toLowerCase().replace('-prod', '').replace('-stage', '');
        // Derive process name from package name if not provided in the config
        this.processName = appConfig.processName || appConfig.packageName.split('.').slice(0, 2).join('.');
        this.intervalIds = [];
        this.isCleaningUp = false;
        this.testShouldEnd = false;
        this.recordingPath = null;
        this.currentRunId = null;
    }

    async initialize() {
        // Get the current runId from the store
        this.currentRunId= runIdStore.getCurrentRunId();
        
        if (!this.currentRunId) {
            console.error('[MonkeyRunner] WARNING: No runId available. Test status updates may not work correctly.');
            return false;
        }
        
        // Collect cold and warm start times before starting monkey
        let coldStart = { total: null, wait: null };
        let warmStart = { total: null, wait: null };
        try {
            console.log('[MonkeyRunner] Collecting cold/warm start times...');
            // Cold start: force-stop then start -W
            await runCommand(`gtimeout 10 adb -s ${this.deviceId} shell am force-stop ${this.packageName}`, 'FORCE-STOP');
            const coldOutput = await runCommand(`gtimeout 10 adb -s ${this.deviceId} shell am start -W ${this.activityName}`, 'COLD-START');
            const coldTotal = coldOutput.match(/TotalTime:\s*(\d+)/);
            const coldWait = coldOutput.match(/WaitTime:\s*(\d+)/);
            if (coldTotal) coldStart.total = parseInt(coldTotal[1], 10);
            if (coldWait) coldStart.wait = parseInt(coldWait[1], 10);
            // Warm start: just start -W
            await runCommand(`gtimeout 10 adb -s ${this.deviceId} shell input keyevent 3`, 'WARM-START');
            const warmOutput = await runCommand(`gtimeout 10 adb -s ${this.deviceId} shell am start -W ${this.activityName}`, 'WARM-START');
            const warmTotal = warmOutput.match(/TotalTime:\s*(\d+)/);
            const warmWait = warmOutput.match(/WaitTime:\s*(\d+)/);
            if (warmTotal) warmStart.total = parseInt(warmTotal[1], 10);
            if (warmWait) warmStart.wait = parseInt(warmWait[1], 10);
        } catch (e) {
            console.warn('[MonkeyRunner] Could not collect cold/warm start times:', e.message);
        }
        // Save to MongoDB (update StartTimes record)
        try {
            console.log('[MonkeyRunner] Saving cold/warm start times to MongoDB...');
            console.log('[MonkeyRunner] Cold start:', coldStart);
            console.log('[MonkeyRunner] Warm start:', warmStart);
            const runId = this.currentRunId;
            console.log('[MonkeyRunner]Cold/Start Times Run ID:', runId);
            const StartTimes = require('../models/StartTimes');
            const startTime = new StartTimes({
                runId: runId,
                coldStartTime: coldStart,
                warmStartTime: warmStart
            });
            await startTime.save();
           
        } catch (e) {
            console.warn('[MonkeyRunner] Could not update StartTimes record with start times:', e.message);
        }
        
        // Make sure logger is initialized with the current runId
        const { initLogger } = require('./modules/logger');
        initLogger(this.currentRunId);
        
        await updateTestStatus('RUNNING', { runId: this.currentRunId });
        monkeyLogs(`[MonkeyRunner] Test started with runId: ${this.currentRunId}`); 
        
        // Update run info
        runIdStore.trackRun(this.currentRunId, {
            packageName: this.packageName,
            deviceId: this.deviceId,
            startTime: new Date().toISOString()
        });
        
        // Start screen recording
        try {
            const isRecordingSupported = await screenRecorder.isScreenRecordSupported(this.deviceId);
            if (isRecordingSupported) {
                monkeyLogs(`[MonkeyRunner] Starting screen recording for test run ${this.currentRunId}`);
                this.recordingPath = await screenRecorder.startRecording(this.deviceId, this.currentRunId);
                monkeyLogs(`[MonkeyRunner] Recording to: ${this.recordingPath}`);
                
                // Update status with recording info
                await updateTestStatus('MONKEY_RUNNING', { 
                    recordingPath: this.recordingPath
                });
            } else {
                monkeyLogs(`[MonkeyRunner] Screen recording not supported for device ${this.deviceId}`);
            }
        } catch (error) {
            monkeyLogs(`[MonkeyRunner] Error starting screen recording: ${error.message}`);
            // Continue with test even if recording fails
        }
        await delay(5000);

        return await startMonkey(this.packageName,this.product,this.deviceId);
    }

   
    // Setup monitoring intervals
    setupMonitoring() {
      
        // WiFi check interval
        const wifiIntervalId = setInterval(() => {
            if (this.testShouldEnd) {
                clearInterval(wifiIntervalId);
                return;
            }
            ensureWiFiEnabled(this.deviceId);
        }, 20000);
        this.intervalIds.push(wifiIntervalId);

        // Start logcat monitoring
        startLogcat(this.packageName, 100, 2000, this.deviceId);
    }

    // Screen monitoring and recovery
    async monitorScreen() {
        console.log('[MonkeyRunner] Monitoring screen...');
        monkeyLogs('[MonkeyRunner] Monitoring screen...');
        try {
            const currentScreen = await getCurrentScreen(this.deviceId, this.currentRunId,this.processName,this.packageName,this.appName);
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
            const limit = getScreenLimits(this.appName)[currentScreen] || 0;

            monkeyLogs(`[MonkeyRunner] Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s out of ${limit}s`);

            if (limit > 0 && elapsed > limit) {
                await attemptRecovery(currentScreen, this.deviceId, this.appName,this.activityName,this.packageName,this.product);
                updateScreenTimer(currentScreen, Date.now() / 1000);
            }
        } catch (err) {
            console.error('Error in screen monitoring:', err);
            monkeyLogs(`[MonkeyRunner] Error in screen monitoring: ${err}`);
        }
    }

    // Cleanup resources
    async cleanup(exitStatus = 'ABORTED') {
        console.log('[MonkeyRunner] Cleanup called...');
        monkeyLogs('[MonkeyRunner] Cleanup called...');          
        this.testShouldEnd = true;
        
        const { deviceId } = loadAppConfig();
        this.deviceId = deviceId;
        
        if (this.isCleaningUp) {
            console.log('[MonkeyRunner] Cleanup already in progress...');
            return;
        }

        this.isCleaningUp = true;
        console.log('[MonkeyRunner] Starting cleanup process...');
        monkeyLogs('[MonkeyRunner] Starting cleanup process...');

        try {
            // Get current runId from store (in case the imported one is lost)
            
            if (!this.currentRunId) {
                console.error('ERROR: [MonkeyRunner] No runId available during cleanup. Status updates will fail.');
                process.exit(1);
                return;
            }
            
            monkeyLogs(`[MonkeyRunner] Cleaning up for runId: ${this.currentRunId}`);
            
            // Capture the runId in local scope to ensure it's available throughout cleanup
            const capturedRunId = this.currentRunId;
            
            // Stop screen recording if it was started
            if (this.recordingPath) {
                try {
                    monkeyLogs(`[MonkeyRunner] Stopping screen recording for device ${this.deviceId}`);
                    const finalRecordingPath = await screenRecorder.stopRecording(this.deviceId);
                    if (finalRecordingPath) {
                        monkeyLogs(`[MonkeyRunner] Screen recording saved to: ${finalRecordingPath}`);
                        // Update status with final recording path
                        await updateTestStatus(exitStatus, { 
                            recordingPath: finalRecordingPath,
                            runId: this.currentRunId
                        });
                    }
                } catch (error) {
                    monkeyLogs(`[MonkeyRunner] Error stopping screen recording: ${error.message}`);
                    // Continue cleanup even if recording stop fails
                }
            } else {
                await updateTestStatus(exitStatus, { runId: this.currentRunId });
            }

            // Process device logs for exceptions
            try {
                const { appConfig } = loadAppConfig();
                const logsPath = path.join(process.cwd(), 'logs', this.currentRunId);
                
                monkeyLogs(`[MonkeyRunner] Processing device logs for exceptions from ${logsPath}`);
                await exceptionService.processDeviceLogs(
                    this.currentRunId,
                    appConfig.appVersion || 'unknown',
                    logsPath
                );
                monkeyLogs('[MonkeyRunner] Exception processing completed');
            } catch (error) {
                console.error('[MonkeyRunner] Error processing exceptions:', error);
                monkeyLogs(`[MonkeyRunner] Error processing exceptions: ${error.message}`);
                // Continue cleanup even if exception processing fails
            }

            // Clear intervals
            this.intervalIds.forEach(id => clearInterval(id));
        
            await stopMonkey(this.deviceId);
            stopLogcat();
            
            // Clean up logger
            const { cleanup: cleanupLogger } = require('./modules/logger');
            cleanupLogger();
          
            // Final WiFi check
            await ensureWiFiEnabled();

            // Mark the run as complete but keep the runId available
            runIdStore.completeRun(this.currentRunId, exitStatus, {
                endTime: new Date().toISOString()
            });

            console.log('[MonkeyRunner] All resources cleaned up. Exiting gracefully.');
            monkeyLogs('[MonkeyRunner] All resources cleaned up. Exiting gracefully.');
            
            // Now that we're completely done, finalize the run and clear the runId
            runIdStore.finalizeRun(this.currentRunId);
        } catch (error) {
            console.error('[MonkeyRunner] Error during cleanup:', error);
            // Try to get runId again in case of error
            if (this.currentRunId) {
                runIdStore.completeRun(this.currentRunId, 'ERROR', {
                    endTime: new Date().toISOString(),
                    error: error.message
                });
                runIdStore.finalizeRun(this.currentRunId);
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

        monkeyLogs(`[MonkeyRunner] Test will end at: ${new Date(endTime).toISOString()}`);
        
        this.initialize();

        this.setupMonitoring();

        // Set timeout for test duration
        const timeoutId = setTimeout(async () => {
            console.log(`[MonkeyRunner] Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
            monkeyLogs(`[MonkeyRunner] Test duration of ${durationInMinutes} minutes reached. Setting end flag...`);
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
    console.log(`[MonkeyRunner] Using custom runId from frontend: ${customRunId}`);
    runIdStore.setCurrentRunId(customRunId);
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
    console.error('[MonkeyRunner] Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    monkeyLogs('[MonkeyRunner] Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
    process.exit(1);
}

// Create and run the monkey runner
const runner = new MonkeyRunner();

// Setup error handlers
process.on('SIGINT', () => {
    console.log('[MonkeyRunner] Received SIGINT signal, setting end flag...');
    monkeyLogs('[MonkeyRunner] Received SIGINT signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('SIGTERM', () => {
    console.log('[MonkeyRunner] Received SIGTERM signal, setting end flag...');
    monkeyLogs('[MonkeyRunner] Received SIGTERM signal, setting end flag...');
    runner.testShouldEnd = true;
    runner.cleanup('ABORTED');
});

process.on('uncaughtException', async (err) => {
    console.error('[MonkeyRunner] Uncaught Exception:', err);
    monkeyLogs('[MonkeyRunner] Uncaught Exception:', err);
    runner.testShouldEnd = true;
    await runner.cleanup('FAILED');
});

// Start the test
runner.runTest(timeoutInMinutes);
 