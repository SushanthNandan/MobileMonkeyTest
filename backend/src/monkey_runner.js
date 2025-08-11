const { startLogcat, stopLogcat } = require('./modules/logcatManager');
const { startMonkey, stopMonkey } = require('./modules/monkeyController');
const { getCurrentScreen, getScreenLimits, attemptRecovery, updateTestStatus } = require('./modules/screenManager');
const { delay, ensureWiFiEnabled } = require('./modules/systemUtils');
const { monkeyLogs, initLogger } = require('./modules/logger');
const { loadAppConfig } = require('./modules/appConfigLoader');
const { getScreenTimers, updateScreenTimer } = require('./modules/stateManager');
const runIdStore = require('./modules/runIdStore');
const screenRecorder = require('./modules/screenRecorder');
const { runCommand, spawnCmd } = require('./modules/adbUtils');
const exceptionService = require('./services/exceptionService');
const mongoose = require('mongoose');
const path = require('path');

// MongoDB Configuration
const DB_NAME = process.env.DB_NAME;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';

// Initialize MongoDB connection
mongoose.connect(`${MONGODB_URI}/${DB_NAME}`)
    .then(() => console.log(`[MonkeyRunner] MongoDB connected to database: ${DB_NAME} at ${MONGODB_URI}`))
    .catch(err => console.error('[MonkeyRunner] MongoDB connection error:', err));

class MonkeyRunner {
    constructor() {
        // Load configuration
        const { appConfig, deviceId } = loadAppConfig();
        
        // Device and app configuration
        this.deviceId = deviceId;
        this.packageName = appConfig.packageName;
        this.activityName = appConfig.activityName;
        this.product = appConfig.product;
        this.appName = appConfig.name.toLowerCase().replace(/-prod|-stage/g, '');
        this.processName = appConfig.processName || this.packageName.split('.').slice(0, 2).join('.');
        
        // Test state
        this.testShouldEnd = false;
        this.isCleaningUp = false;
        this.currentRunId = null;
        
        // Resources
        this.intervalIds = [];
        this.recordingPath = null;
        
        // Cache command line args
        const args = CommandLineArgs.parse();
        this.timeoutInMinutes = args.timeoutInMinutes;
    }

    async initialize() {
        try {
            // Initialize run ID and logging
            this.currentRunId = runIdStore.getCurrentRunId();
            initLogger(this.currentRunId);

            if (!this.currentRunId) {
                console.error('[MonkeyRunner] WARNING: No runId available. Test status updates may not work correctly.');
                return false;
            }

            // Collect app start times
            const startTimes = await this.collectAppStartTimes();
            await this.saveStartTimes(startTimes);

            // Initialize test status
            await updateTestStatus('RUNNING', { runId: this.currentRunId });
            monkeyLogs(`[MonkeyRunner] Test started with runId: ${this.currentRunId}`);

            // Update run info
            runIdStore.trackRun(this.currentRunId, {
                packageName: this.packageName,
                deviceId: this.deviceId,
                startTime: new Date().toISOString()
            });

            // Start screen recording
            const recordingStarted = await this.initializeScreenRecording();
            if (!recordingStarted) {
                monkeyLogs('[MonkeyRunner] WARNING: Screen recording failed to start. Continuing without recording.');
            }

            await delay(5000);
            return await startMonkey(this.packageName, this.product, this.deviceId);
        } catch (error) {
            console.error('[MonkeyRunner] Initialization failed:', error);
            return false;
        }
    }

    async collectAppStartTimes() {
        try {
            console.log('[MonkeyRunner] Collecting cold/warm start times...');

            // Helper to run a command with spawn and collect output
            const runWithSpawn = (cmdString) => {
                return new Promise((resolve, reject) => {
                    const [cmd, ...args] = cmdString.split(' ');
                    const proc = spawnCmd(cmd, args);
                    let stdout = '';
                    let stderr = '';
                    proc.stdout.on('data', (data) => { stdout += data.toString(); });
                    proc.stderr.on('data', (data) => { stderr += data.toString(); });
                    proc.on('close', (code) => {
                        if (code !== 0) {
                            console.warn(`[MonkeyRunner] Spawned command exited with code ${code}: ${stderr}`);
                        }
                        resolve(stdout);
                    });
                    proc.on('error', (err) => {
                        reject(err);
                    });
                });
            };

            // Cold start measurement
            await runWithSpawn(`gtimeout 10 adb -s ${this.deviceId} shell am force-stop ${this.packageName}`);
            const coldOutput = await runWithSpawn(`gtimeout 15 adb -s ${this.deviceId} shell am start -W ${this.activityName} -c android.intent.category.LAUNCHER -a android.intent.action.MAIN`);

            // Warm start measurement
            await runWithSpawn(`gtimeout 10 adb -s ${this.deviceId} shell input keyevent 4`);
            const warmOutput = await runWithSpawn(`gtimeout 15 adb -s ${this.deviceId} shell am start -W ${this.activityName} -c android.intent.category.LAUNCHER -a android.intent.action.MAIN`);

            return {
                cold: this.parseStartTimes(coldOutput),
                warm: this.parseStartTimes(warmOutput)
            };
        } catch (error) {
            console.warn('[MonkeyRunner] Could not collect start times:', error.message);
            return { cold: { total: null, wait: null }, warm: { total: null, wait: null } };
        }
    }

    parseStartTimes(output) {
        console.log('Cold/Warm Output:', output);
        const times = { total: null, wait: null };
        const totalMatch = output.match(/TotalTime:\s*(\d+)/);
        const waitMatch = output.match(/WaitTime:\s*(\d+)/);
        
        if (totalMatch) times.total = parseInt(totalMatch[1], 10);
        if (waitMatch) times.wait = parseInt(waitMatch[1], 10);
        
        return times;
    }

    async saveStartTimes(startTimes) {
        try {
            console.log('[MonkeyRunner] Saving start times to MongoDB...');
            const StartTimes = require('../models/StartTimes');
            
            const startTimeRecord = new StartTimes({
                runId: this.currentRunId,
                coldStartTime: startTimes.cold,
                warmStartTime: startTimes.warm
            });
            
            await startTimeRecord.save();
        } catch (error) {
            console.warn('[MonkeyRunner] Could not save start times:', error.message);
        }
    }

    async initializeScreenRecording() {
        try {
           
            // Start recording with cached timeout value
            monkeyLogs(`[MonkeyRunner] Starting screen recording for test run ${this.currentRunId}`);
            this.recordingPath = await screenRecorder.startRecording(
                this.deviceId,
                this.currentRunId,
                this.timeoutInMinutes
            );

            if (!this.recordingPath) {
                throw new Error('Recording failed to start - no recording path returned');
            }

            monkeyLogs(`[MonkeyRunner] Recording to: ${this.recordingPath}`);

            // Update test status with recording path
            await updateTestStatus('MONKEY_RUNNING', {
                runId: this.currentRunId,
                recordingPath: this.recordingPath
            });

            return true;
        } catch (error) {
            monkeyLogs(`[MonkeyRunner] Error starting screen recording: ${error.message}`);
            // Reset recording path if initialization failed
            this.recordingPath = null;
            return false;
        }
    }

    // Setup monitoring intervals
    setupMonitoring() {
        // WiFi check interval
        const wifiIntervalId = setInterval(async () => {
            if (this.testShouldEnd) {
                clearInterval(wifiIntervalId);
                return;
            }
            await ensureWiFiEnabled(this.deviceId);
        }, 90000);
        this.intervalIds.push(wifiIntervalId);

        // Start logcat monitoring
        startLogcat(this.packageName, this.deviceId);
    }

    // Screen monitoring and recovery
    async monitorScreen() {
        // Check if we should stop monitoring
        if (this.testShouldEnd || this.isCleaningUp) {
            return;
        }

        try {
            const currentScreen = await getCurrentScreen(
                this.deviceId,
                this.currentRunId,
                this.processName,
                this.packageName,
                this.product
            );

            if (currentScreen === 'CRASH') {
                await this.cleanup('FAILED');
                return;
            }

            await this.handleScreenTiming(currentScreen);
        } catch (error) {
            console.error('[MonkeyRunner] Error in screen monitoring:', error);
            monkeyLogs(`[MonkeyRunner] Error in screen monitoring: ${error.message}`);
            
            // If there's a critical error, stop the test
            if (error.message.includes('device') || error.message.includes('adb')) {
                console.error('[MonkeyRunner] Critical error detected, stopping test...');
                await this.cleanup('FAILED');
            }
        }
    }

    async handleScreenTiming(currentScreen) {
        const now = Date.now() / 1000;
        const screenTimers = getScreenTimers();

        if (!screenTimers[currentScreen]) {
            updateScreenTimer(currentScreen, now);
            return;
        }

        const elapsed = now - screenTimers[currentScreen];
        const limit = getScreenLimits(this.product)[currentScreen] || 0;

        monkeyLogs(`[MonkeyRunner] Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s out of ${limit}s`);

        if (limit > 0 && elapsed > limit) {
            await attemptRecovery(
                currentScreen,
                this.deviceId,
                this.product,
                this.activityName,
                this.packageName,
                this.product
            );
            updateScreenTimer(currentScreen, now);
        }
    }

    // Cleanup resources
    async cleanup(exitStatus = 'ABORTED') {
        if (this.isCleaningUp) {
            console.log('[MonkeyRunner] Cleanup already in progress...');
            return;
        }

        console.log('[MonkeyRunner] Starting cleanup process...');
        monkeyLogs('[MonkeyRunner] Starting cleanup process...');
        
        // Set flags to stop all monitoring immediately
        this.isCleaningUp = true;
        this.testShouldEnd = true;

        try {
            if (!this.currentRunId) {
                console.error('[MonkeyRunner] ERROR: No runId available during cleanup. Status updates will fail.');
                process.exit(1);
                return;
            }

            await this.cleanupScreenRecording(exitStatus);
            await this.processDeviceLogs();
            await this.cleanupResources();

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
            this.handleCleanupError(error);
        }

        // Allow time for final logging and force exit after timeout
        setTimeout(() => {
            console.log('[MonkeyRunner] Force exiting after cleanup timeout');
            process.exit(exitStatus === 'FAILED' ? 1 : 0);
        }, 10000); // Reduced from 30 seconds to 10 seconds
    }

    async cleanupScreenRecording(exitStatus) {
        if (!this.recordingPath) return;

        try {
            monkeyLogs(`[MonkeyRunner] Stopping screen recording for device ${this.deviceId}`);
            const finalRecordingPath = await screenRecorder.stopRecording(this.deviceId);
            
            if (finalRecordingPath) {
                monkeyLogs(`[MonkeyRunner] Screen recording saved to: ${finalRecordingPath}`);
                await updateTestStatus(exitStatus, {
                    recordingPath: finalRecordingPath,
                    runId: this.currentRunId
                });
            }
        } catch (error) {
            monkeyLogs(`[MonkeyRunner] Error stopping screen recording: ${error.message}`);
        }
    }

    async processDeviceLogs() {
        try {
            const { appConfig } = loadAppConfig();
            const logsPath = path.join(process.cwd(), 'logs', this.currentRunId);

            monkeyLogs(`[MonkeyRunner] Processing device logs for exceptions from ${logsPath}`);
            await exceptionService.processDeviceLogs(
                this.currentRunId,
                appConfig.appVersion || 'unknown',
                logsPath
            );
            monkeyLogs('[MonkeyRunner] ADB Exceptions are proccessed');
        } catch (error) {
            console.error('[MonkeyRunner] Error processing exceptions:', error);
            monkeyLogs(`[MonkeyRunner] Error processing exceptions: ${error.message}`);
        }
    }

    async cleanupResources() {
        // Clear intervals
        this.intervalIds.forEach(id => clearInterval(id));
        
        // Stop processes
        await stopMonkey(this.deviceId);
        stopLogcat();
        
        // Clean up logger
        const { cleanup: cleanupLogger } = require('./modules/logger');
        cleanupLogger();
        
        // Final WiFi check
        await ensureWiFiEnabled(this.deviceId);
    }

    handleCleanupError(error) {
        if (this.currentRunId) {
            runIdStore.completeRun(this.currentRunId, 'ERROR', {
                endTime: new Date().toISOString(),
                error: error.message
            });
            runIdStore.finalizeRun(this.currentRunId);
        }
    }

    // Main test execution
    async runTest(durationInMinutes) {
        const startTime = Date.now();
        const durationInMilliseconds = durationInMinutes * 60 * 1000;
        
        await this.initialize();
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
            try {
                await this.monitorScreen();
                // Add delay to prevent excessive CPU usage
                await delay(1000);
            } catch (error) {
                console.error('[MonkeyRunner] Error in main monitoring loop:', error);
                monkeyLogs(`[MonkeyRunner] Error in main monitoring loop: ${error.message}`);
                
                // If there's a critical error, break the loop
                if (error.message.includes('device') || error.message.includes('adb')) {
                    console.error('[MonkeyRunner] Critical error in monitoring loop, stopping...');
                    break;
                }
            }
        }
        
        console.log('[MonkeyRunner] Monitoring loop ended');
        monkeyLogs('[MonkeyRunner] Monitoring loop ended');
    }
}

// Command line argument parsing
class CommandLineArgs {
    static parse() {
        const args = process.argv.slice(2);
        
        if (args.includes('--help')) {
            this.showHelp();
            process.exit(0);
        }

        const timeoutArg = args.find(arg => arg.startsWith('--timeout='));
        const timeoutInMinutes = timeoutArg ? parseInt(timeoutArg.split('=')[1], 10) : 1;

        if (isNaN(timeoutInMinutes) || timeoutInMinutes <= 0) {
            console.error('[MonkeyRunner] Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
            monkeyLogs('[MonkeyRunner] Invalid timeout value. Please provide a valid number of minutes using --timeout=<minutes>.');
            process.exit(1);
        }

        const runIdArg = args.find(arg => arg.startsWith('--run-id='));
        const customRunId = runIdArg ? runIdArg.split('=')[1] : null;

        if (customRunId) {
            console.log(`[MonkeyRunner] Using custom runId from frontend: ${customRunId}`);
            runIdStore.setCurrentRunId(customRunId);
        }

        // Parse rnBuild parameter
        const rnBuildArg = args.find(arg => arg.startsWith('--rn-build='));
        const rnBuild = rnBuildArg ? rnBuildArg.split('=')[1] : null;

        if (rnBuild) {
            console.log(`[MonkeyRunner] Using RN Build: ${rnBuild}`);
            // Store rnBuild in runIdStore
            const currentRunId = runIdStore.getCurrentRunId();
            if (currentRunId) {
                const runData = runIdStore.getRun(currentRunId) || {};
                runIdStore.trackRun(currentRunId, {
                    ...runData,
                    testData: {
                        ...runData.testData,
                        rnBuild
                    }
                });
            }
        }

        return { timeoutInMinutes };
    }

    static showHelp() {
        console.log(`
Usage: node monkey_runner.js [options]

Options:
  --app=<app-name>            Specify which app configuration to use
  --device-id=<device-id>     Specify the Android device ID to test on
  --APK_NAME=<path-to-apk>    Specify the APK file to install
  --timeout=<minutes>         Specify test duration in minutes (default: 1)
  --api-url=<url>             Specify backend API URL (default: uses environment PORT or 5002)
  --run-id=<id>               Specify a custom run ID for this test (generated by frontend)
  --rn-build=<build>          Specify the React Native build version for code coverage
  --help                      Display this help message
`);
    }
}

// Error handlers
function setupErrorHandlers(runner) {
    process.on('SIGINT', async () => {
        console.log('[MonkeyRunner] Received SIGINT signal, setting end flag...');
        monkeyLogs('[MonkeyRunner] Received SIGINT signal, setting end flag...');
        runner.testShouldEnd = true;
        await runner.cleanup('ABORTED');
    });

    process.on('SIGTERM', async () => {
        console.log('[MonkeyRunner] Received SIGTERM signal, setting end flag...');
        monkeyLogs('[MonkeyRunner] Received SIGTERM signal, setting end flag...');
        runner.testShouldEnd = true;
        await runner.cleanup('ABORTED');
    });

    process.on('uncaughtException', async (err) => {
        console.error('[MonkeyRunner] Uncaught Exception:', err);
        monkeyLogs('[MonkeyRunner] Uncaught Exception:', err);
        runner.testShouldEnd = true;
        await runner.cleanup('FAILED');
    });
}

// Main execution
async function main() {
    const { timeoutInMinutes } = CommandLineArgs.parse();
    const runner = new MonkeyRunner();
    setupErrorHandlers(runner);
    await runner.runTest(timeoutInMinutes);
}

main().catch(error => {
    console.error('[MonkeyRunner] Fatal error:', error);
    process.exit(1);
});
 