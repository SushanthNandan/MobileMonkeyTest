const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const runIdStore = require('../src/modules/runIdStore');
const { loadAppConfig,getAppConfig } = require('../src/modules/appConfigLoader');
const { loadProductConfig } = require('../src/modules/productConfigLoader');
const axios = require('axios');


// Global state variables
let monkeyProcess = null;
let monkeyTimeout = 5; // Default timeout in minutes
let currentDeviceId = null; // Track the current device ID

// Load the app configuration for cleanup purposes
let packageName;
try {
    const { appConfig , API_URL } = loadAppConfig();
    packageName = appConfig ? appConfig.packageName : null;
} catch (error) {
    console.error('Error loading app config:', error);
    packageName = null;
}

// Track WebdriverIO test status
let currentTestStatus = {
    isRunning: false,
    type: 'wdio',
    testId: null,
    testName: null,
    startTime: null,
    status: null,
    error: null
};

// Track monkey status separately
let currentMonkeyStatus = {
    isRunning: false,
    type: 'monkey',
    appName: null,
    deviceId: null,
    startTime: null,
    status: null,
};

/**
 * Update the current test status and optionally send a dashboard update
 */
const updateCurrentTestStatus = async (statusUpdate, dashboardStatus, dashboardData) => {
    currentTestStatus = { ...currentTestStatus, ...statusUpdate };
    
    if (dashboardStatus) {
        try {
            // Ensure we include runId in all status updates
            const runId = statusUpdate.runId || runIdStore.getCurrentRunId();
            const dataWithRunId = {
                ...dashboardData,
                runId: runId
            };
            
            if (!dataWithRunId.runId) {
                console.error(`[MonkeyController] No runId available for test status update to ${dashboardStatus}`);
                return;
            }
            
            await updateTestStatus(dashboardStatus, dataWithRunId);
        } catch (error) {
            console.error(`[MonkeyController] Failed to update test status to ${dashboardStatus}:`, error);
        }
    }
};

/**
 * Update the current monkey status and optionally send a dashboard update
 */
const updateCurrentMonkeyStatus = async (statusUpdate, dashboardStatus, dashboardData) => {
    // Make sure we have the current runId in the status update
    const runId = statusUpdate.runId || runIdStore.getCurrentRunId();
    if (runId && !statusUpdate.runId) {
        statusUpdate.runId = runId;
    }
    
    // Update the monkey status
    currentMonkeyStatus = { ...currentMonkeyStatus, ...statusUpdate };
    
    // Send a dashboard update if requested
    if (dashboardStatus) {
        try {
            // Make sure dashboardData includes a runId
            const dataWithRunId = { 
                ...dashboardData,
                runId: runId || dashboardData?.runId
            };
            
            if (!dataWithRunId.runId) {
                console.error(`[MonkeyController] No runId available for dashboard update to ${dashboardStatus}`);
                return;
            }
            
            await updateTestStatus(dashboardStatus, dataWithRunId);
        } catch (error) {
            console.error(`[MonkeyController] Failed to update monkey status to ${dashboardStatus}:`, error);
        }
    }
};


// Function to update test status in database
async function updateTestStatus(status, crashInfo = null) {
    try {
        // Get runId from crashInfo first (if provided), then from store
        const runId = crashInfo?.runId || runIdStore.getCurrentRunId();
        
        // If we still don't have a runId, log an error but continue
        if (!runId) {
            console.error('[MonkeyController] WARNING:  No runId available for status update. This may cause tracking issues.');
            return; // Don't proceed without a runId
        }
        
        console.log(`[MonkeyController] Using runId for status update: ${runId}`);
        
        // Process crashInfo if it contains a recording path
        let processedCrashInfo = crashInfo ? {...crashInfo} : null;
        if (processedCrashInfo && processedCrashInfo.recordingPath) {
            // Check if it's an absolute path
            if (processedCrashInfo.recordingPath.startsWith('/')) {
                // Get just the filename (screen_recording.mp4)
                const filename = path.basename(processedCrashInfo.recordingPath);
                console.log(`[MonkeyController] Converted absolute recording path to filename: ${filename}`);
                processedCrashInfo.recordingPath = filename;
            }
        }
        
        const data = {
            runId: runId,
            status,
            timestamp: new Date(),
            crashInfo: processedCrashInfo
        };
        
        // Construct API URL from PORT environment variable or use default
        const port = process.env.PORT || 5002;
        const apiUrl = `http://localhost:${port}`;
        console.log(`[MonkeyController] Updating test status to: ${status} for runId: ${runId} at ${apiUrl}`);

        try {
            await axios.post(`${apiUrl}/api/test-status`, data);
            console.log(`[MonkeyController] Test status updated to ${status} successfully`);
        } catch (error) {
            console.error(`[MonkeyController] Failed to post status update to ${apiUrl}/api/test-status:`, error.message);
        }
        
        // Update runIdStore if we're completing a test
        if (['PASSED', 'FAILED', 'ABORTED', 'MONKEY_CRASHED'].includes(status)) {
            runIdStore.completeRun(runId, status, {
                endTime: new Date().toISOString(),
                ...(processedCrashInfo ? { crashInfo: processedCrashInfo } : {})
            });
        }
    } catch (error) {
        console.error(`[MonkeyController]  Failed to update test status:`, error.message);
    }
}

/**
 * Reset status objects to default state
 */
const resetStatusObjects = () => {
    currentTestStatus = {
        isRunning: false,
        type: 'wdio',
        testId: null,
        testName: null,
        startTime: null,
        status: null,
        error: null
    };
    
    currentMonkeyStatus = {
        isRunning: false,
        type: 'monkey',
        appName: null,
        deviceId: null,
        startTime: null,
        status: null,
    };
};

/**
 * Run WebdriverIO test before starting Monkey
 */
const runWdioTest = async (testData) => {
    return new Promise((resolve, reject) => {
        try {
            // Load test metadata
            const testMetadataPath = path.join(__dirname, '../../tests/wdio/test-metadata.json');
            if (!fs.existsSync(testMetadataPath)) {
                return reject(new Error('[MonkeyController] Test metadata file not found'));
            }
            
            const testMetadata = JSON.parse(fs.readFileSync(testMetadataPath, 'utf8'));
            
            // Find the test
            const test = testMetadata.tests.find(t => t.id === testData.testId);
            if (!test) {
                return reject(new Error(`[MonkeyController] Test with ID ${testData.testId} not found`));
            }
            
            // Check if test file exists
            const testFilePath = path.join(__dirname, '../../', test.path);
            if (!fs.existsSync(testFilePath)) {
                return reject(new Error(`[MonkeyController] Test file not found at ${test.path}`));
            }
            
            console.log(`[MonkeyController] Running WebdriverIO test: ${test.name}`);
            
            // Set up APK path if needed
            let env = { ...process.env };
            let apkPath = null;
            
            if (testData.apkId) {
                // Find APK file path
                const apkDbPath = path.join(__dirname, '../../apks/apk_database.json');
                if (fs.existsSync(apkDbPath)) {
                    const apkDb = JSON.parse(fs.readFileSync(apkDbPath, 'utf8'));
                    const apk = apkDb.find(a => a.id === testData.apkId);
                    
                    if (apk) {
                        apkPath = apk.path;
                        env.APK_PATH = apkPath;
                        console.log(`Using APK for test: ${apk.name} (${apkPath})`);
                    }
                }
            }
            
            // Get package name from app config
            if (packageName) {
                env.PACKAGE_NAME = packageName;
            }
            
            // Set device ID if provided
            if (testData.deviceId) {
                env.DEVICE_ID = testData.deviceId;
            }
            
            // Run the test using WebdriverIO directly
            const wdioPath = path.join(__dirname, '../../node_modules/.bin/wdio');
            const configPath = path.join(__dirname, '../../tests/wdio/wdio.conf.js');
            
            console.log(`[MonkeyController] Starting WebdriverIO with spec: ${testFilePath}`);
            
            // Add additional command line arguments if needed
            const wdioArgs = [configPath, '--spec', testFilePath];
            
            // Log environment variables for debugging
            console.log('Test environment variables:');
            if (env.APK_PATH) console.log(`- APK_PATH: ${env.APK_PATH}`);
            if (env.PACKAGE_NAME) console.log(`- PACKAGE_NAME: ${env.PACKAGE_NAME}`);
            if (env.DEVICE_ID) console.log(`- DEVICE_ID: ${env.DEVICE_ID}`);
            
            const wdioProcess = spawn(wdioPath, wdioArgs, { 
                env,
                stdio: 'pipe'
            });
            
            let output = '';
            
            wdioProcess.stdout.on('data', (data) => {
                const dataStr = data.toString();
                output += dataStr;
                console.log(`[MonkeyController] WebdriverIO: ${dataStr}`);
            });
            
            wdioProcess.stderr.on('data', (data) => {
                const dataStr = data.toString();
                output += dataStr;
                console.error(`[MonkeyController] WebdriverIO error: ${dataStr}`);
            });
            
            wdioProcess.on('close', (code) => {
                console.log(`[MonkeyController] WebdriverIO test exited with code ${code}`);
                
                if (code === 0) {
                    updateCurrentTestStatus({
                        isRunning: false,
                        type: 'wdio',
                        testId: testData.testId,
                        testName: test.name,
                        endTime: new Date(),
                        status: 'PASSED'
                    });

                    resolve({
                        success: true,
                        message: `Test "${test.name}" completed successfully`,
                        test
                    });
                } else {
                    updateCurrentTestStatus({
                        isRunning: false,
                        type: 'wdio',
                        testId: testData.testId,
                        testName: test.name,
                        status: 'FAILED',
                        endTime: new Date(),
                        error: `WebdriverIO test failed with exit code ${code}`
                    });

                    updateCurrentMonkeyStatus({
                        isRunning: false,
                        status: 'FAILED',
                        endTime: new Date(),
                        error: `WebdriverIO test failed with exit code ${code}`
                    });
                    
                    const crashInfo = {
                        screen: 'WebdriverIO Test',
                        crashText: `WebdriverIO test failed with exit code ${code}`,
                        detectedKeywords: `WebdriverIO test failed with exit code ${code}`,
                        screenshotPath: `WebdriverIO test failed with exit code ${code}`
                    };

                    updateTestStatus( 'FAILED', crashInfo);
                }
            });
            
            wdioProcess.on('error', (error) => {
                console.error(`[MonkeyController] WebdriverIO process error: ${error.message}`);
                updateCurrentTestStatus({
                    isRunning: false,
                    type: 'wdio',
                    testId: testData.testId,
                    testName: testData.testName || "Unknown Test",
                    status: 'FAILED',
                    error: error.message,
                    endTime: new Date()
                }
            );
                

            updateCurrentMonkeyStatus({
                isRunning: false,
                status: 'FAILED',
                error: `WebdriverIO test failed with exit code ${code}`,
                endTime: new Date()
            });

           
            const crashInfo = {
                screen: 'WebdriverIO Test',
                crashText: `WebdriverIO test failed with exit code ${code}`,
                detectedKeywords: `WebdriverIO test failed with exit code ${code}`,
                screenshotPath: `WebdriverIO test failed with exit code ${code}`
            };

            updateTestStatus( 'FAILED', crashInfo);

            reject(error);
            });
        } catch (error) {
            console.error('[MonkeyController] Error in test setup:', error);
            updateCurrentTestStatus({
                isRunning: false,
                type: 'wdio',
                testId: testData.testId,
                testName: testData.testName || "Unknown Test",
                status: 'FAILED',
                error: error.message,
                endTime: new Date()
                }
            );

            updateCurrentMonkeyStatus({
                isRunning: false,
                status: 'FAILED',
                error: `WebdriverIO test failed with exit code ${code}`,
                endTime: new Date()
            });

             
           
            const crashInfo = {
                screen: 'WebdriverIO Test',
                crashText: `WebdriverIO test failed with exit code ${code}`,
                detectedKeywords: `WebdriverIO test failed with exit code ${code}`,
                screenshotPath: `WebdriverIO test failed with exit code ${code}`
            };

            updateTestStatus( 'FAILED', crashInfo);

            
            reject(error);
        }
    });
};

/**
 * Configure and start the monkey process
 */
const configureAndStartMonkey = async (app, timeout, deviceId, testData, frontendRunId) => {
    let resolvedLogDir = path.resolve(__dirname, '../src/monkey_runner.js');
    console.log(`[MonkeyController] Resolved Mockey Src Directory: ${resolvedLogDir}`);

    // Frontend runId must be provided
    if (!frontendRunId) {
        console.error('[MonkeyController] ERROR: No frontend runId provided! Status tracking will not work correctly.');
        throw new Error('[MonkeyController] Missing runId parameter from frontend');
    }
    
    const currentRunId = frontendRunId;
    console.log(`[MonkeyController] Tracking runId for this monkey run: ${currentRunId}`);
    
    // Set the runId in the persistent store
    runIdStore.setCurrentRunId(currentRunId);
    runIdStore.trackRun(currentRunId, {
        app,
        deviceId,
        timeout,
        apkPath: testData?.apkPath || ''
    });
    
    // Construct API URL from PORT environment variable or use default
    const port = process.env.PORT || 5002;
    const apiUrl = `http://localhost:${port}`;
    
    // Get product from environment variable or use default
    const product = process.env.PRODUCT || null;
    console.log(`[MonkeyController] Using product for monkey config: ${product || 'default'}`);
    
    console.log(`[MonkeyController] Using API URL for monkey process: ${apiUrl}`);

    // Start the monkey process
    monkeyProcess = spawn('node', [
        `${resolvedLogDir}`,
        `--app=${app}`,
        `--timeout=${timeout}`,
        `--device-id=${deviceId}`,
        `--APK_NAME=${testData?.apkPath || ''}`,
        `--api-url=${apiUrl}`,
        `--run-id=${currentRunId}`,
        `--product=${product || 'default'}`
    ]);

    // Initialize monkey status
    await updateCurrentMonkeyStatus(
        {
            isRunning: true,
            appName: app,
            deviceId: deviceId,
            startTime: new Date(),
            status: 'MONKEY_RUNNING',
            runId: currentRunId,
            product: product
        },
        'MONKEY_RUNNING',
        {
            app,
            deviceId,
            timeout: monkeyTimeout,
            startTime: new Date(),
            runId: currentRunId,
            product: product
        }
    );

    // Handle process events
    monkeyProcess.stdout.on('data', (data) => {
        console.log(`[MonkeyController] Monkey stdout: ${data}`);
    });

    monkeyProcess.stderr.on('data', (data) => {
        console.error(`[MonkeyController] Monkey stderr: ${data}`);
    });

    setupMonkeyProcessListeners(app, deviceId);
    
    return monkeyProcess;
};

/**
 * Centralized function to handle test completion and all associated status updates
 * This ensures consistent runId usage across all status-related operations
 */
const completeMonkeyTest = async (runId, status, exitCode, error = null) => {
    if (!runId) {
        console.error('[MonkeyController] ERROR: completeMonkeyTest called without runId!');
        return;
    }
    
    console.log(`[MonkeyController] Completing monkey test for runId: ${runId} with status: ${status}`);
    
    const endTime = new Date();
    const updateData = {
        isRunning: false,
        status: status,
        exitCode: exitCode,
        endTime: endTime,
        runId: runId
    };
    
    if (error) {
        updateData.error = error;
    }
    
    // Update the monkey status
    await updateCurrentMonkeyStatus(
        updateData,
        status,
        {
            exitCode: exitCode,
            endTime: endTime,
            runId: runId,
            ...(error ? { error } : {})
        }
    );
    
    // Mark the run as complete, but keep the currentRunId available
    // for any remaining code that needs it
    runIdStore.completeRun(runId, status, {
        exitCode: exitCode,
        endTime: endTime.toISOString(),
        ...(error ? { error } : {})
    });
    
    // We don't finalize the run here - that will be done as the very last step
    // after all status updates are complete
};

/**
 * Set up event listeners for the monkey process
 */
const setupMonkeyProcessListeners = (app, deviceId) => {
    // Capture the runId at setup time to ensure it's always available for event handlers
    const capturedRunId = runIdStore.getCurrentRunId();
    console.log(`[MonkeyController] Setting up monkey process listeners with captured runId: ${capturedRunId}`);
    
    if (!capturedRunId) {
        console.error('[MonkeyController] ERROR: No runId available for process listener setup. Status updates may fail.');
    }
    
    monkeyProcess.on('close', async (code) => {
        // Use the captured runId first, fall back to getting it again if needed
        const currentRunId = capturedRunId || runIdStore.getCurrentRunId();
        if (!currentRunId) {
            console.error('[MonkeyController] ERROR: No runId available during process exit. Status update will fail.');
            monkeyProcess = null;
            return;
        }
        
        console.log(`[MonkeyController] Monkey process exited with code ${code} for runId: ${currentRunId}`);
        
        if (code !== 0) {
            console.log(`[MonkeyController] Monkey process exited unexpectedly, performing cleanup...`);
            await completeMonkeyTest(currentRunId, 'MONKEY_CRASHED', code);
        } else {
            await completeMonkeyTest(currentRunId, 'PASSED', code);
        }
        
        // Once all other processing is done, finalize the run
        // This should be the very last thing we do with this runId
        runIdStore.finalizeRun(currentRunId);
        
        monkeyProcess = null;
    });
};

 /**
     * Check if an app is installed on a device
     * @param {string} packageName - The package name of the app to check
     * @param {string} deviceId - The ID of the device to check
     * @returns {Promise<boolean>} - True if app is installed, false otherwise
     */
 async function checkAppPresence(packageName, deviceId) {
    try {
        // Check if any packages match the exact name (not a substring)
        const command = `adb -s ${deviceId} shell "pm list packages | grep '^package:${packageName}$'"`;
        
        const result = await new Promise((resolve) => {
            exec(command, (error, stdout, stderr) => {
                // grep returns exit code 1 if no matches were found
                if (error && error.code === 1) {
                    // No exact match found
                    resolve(false);
                    return;
                }
                
                // Check if we got an exact match
                resolve(stdout.trim() === `package:${packageName}`);
            });
        });
        
        return result;
    } catch (error) {
        console.error(`[DeviceUtils] Error checking exact package: ${error.message}`);
        return false;
    }
}

/**
 * Start the monkey testing process
 */
const startMonkey = async (req, res) => {
    if (monkeyProcess) {
        return res.status(400).json({ 
            success: false, 
            message: 'Monkey is already running' 
        });
    }

    const { app, timeout, deviceId, runId: frontendRunId, runTest, testData } = req.body;
    
    if (!app) {
        return res.status(400).json({ success: false, message: 'App name is required' });
    }
    if (!deviceId) {
        return res.status(400).json({ success: false, message: 'Device ID is required' });
    }
    
    const { appConfig  } = getAppConfig(app);
    packageName = appConfig.packageName;

    console.log(`[MonkeyController] Package name: ${packageName}`);

    // Check if app is installed on device
    const isAppPresent = await checkAppPresence(packageName, deviceId);
    if (!isAppPresent) {
        console.error(`[MonkeyController] App is not installed on the device: ${packageName}`);
        return res.status(400).json({ success: false, message: 'App is not installed on the device' });
    }else{
        console.log(`[MonkeyController] App is installed on the device: ${packageName}`);
    }

   


    // Store the timeout for status reporting
    monkeyTimeout = parseInt(timeout) || 5;
    
    // Store the current device ID for cleanup
    currentDeviceId = deviceId;

    // Reset status objects
    resetStatusObjects();

    // Initialize monkey status
    await updateCurrentMonkeyStatus(
        {
            isRunning: true,
            appName: app,
            deviceId: deviceId,
            startTime: new Date(),
            status: 'MONKEY_YET_TO_START'
        },
        'MONKEY_YET_TO_START',
        {
            app,
            deviceId,
            timeout: monkeyTimeout,
            startTime: new Date()
        }
    );

    try {
        // Run test if requested
        if (runTest && testData && testData.testId) {
            try {

                console.log(`[MonkeyController] Running test ${testData.testId} before starting Monkey`);
            
                // Add device ID to test data
                testData.deviceId = deviceId;
                
                // Update test status to running
                await updateCurrentTestStatus(
                    {
                        isRunning: true,
                        type: 'wdio',
                        testId: testData.testId,
                        testName: `WebDriverIO Test (${app})`,
                        startTime: new Date(),
                        status: 'RUNNING'
                    }
                );
                
                // Run the test
                const testResult = await runWdioTest(testData);
                console.log('[MonkeyController] Test completed successfully:', testResult);
            } catch (error) {
                console.error('[MonkeyController] Test failed:', error);
                await updateCurrentTestStatus(
                    {
                        isRunning: false,
                        type: 'wdio',
                        testId: testData.testId,
                        testName: `WebDriverIO Test (${app})`,
                        status: 'WebdriverIO_FAILED'
                    }
                );
                
                return res.status(500).json({
                    success: false,
                    message: 'Test failed, Monkey not started',
                    error: error.message
                });
            }
        }
        
        // Start the monkey process
        await configureAndStartMonkey(app, monkeyTimeout, deviceId, testData, frontendRunId);
        
        res.json({ 
            success: true, 
            message: 'Monkey started successfully',
            pid: monkeyProcess.pid,
            timeout: monkeyTimeout
        });
    } catch (error) {
        console.error('[MonkeyController] Error starting monkey:', error);
        
        await updateCurrentMonkeyStatus(
            {
                isRunning: false,
                status: 'MONKEY_STARTUP_FAILED',
                error: error.message
            },
            'MONKEY_STARTUP_FAILED',
            {
                error: error.message,
                endTime: new Date()
            }
        );
        
        res.status(500).json({ 
            success: false, 
            message: 'Failed to start monkey',
            error: error.message 
        });
    }
};

/**
 * Get the current status of monkey testing
 */
const getMonkeyStatus = (req, res) => {
    const isRunning = monkeyProcess !== null || currentMonkeyStatus.isRunning === true;
    const pid = monkeyProcess !== null ? monkeyProcess.pid : null;
    
    // Always use the persistent runId store for consistency
    const currentRunId = runIdStore.getCurrentRunId();
    
    // If we have a runId in monkeyStatus, prefer that
    if (currentMonkeyStatus.runId) {
        console.log(`[MonkeyController] Using runId from monkeyStatus: ${currentMonkeyStatus.runId}`);
    } else if (currentRunId) {
        console.log(`[MonkeyController] Using runId from store: ${currentRunId}`);
    } else {
        console.log('[MonkeyController] No runId available in status response');
    }
    
    res.json({
        isRunning,
        pid,
        timeout: monkeyTimeout,
        runId: currentMonkeyStatus.runId || currentRunId || null,
        testStatus: currentTestStatus,
        monkeyStatus: currentMonkeyStatus
    });
};

/**
 * Stop the currently running monkey process
 */
const stopMonkey = async (req, res) => {
    try {
        if (!monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'No monkey process is running' 
            });
        }

        // Capture runId before stopping for status updates
        const currentRunId = runIdStore.getCurrentRunId();
        if (!currentRunId) {
            console.warn('[MonkeyController] No runId available when stopping monkey. Status updates may be incomplete.');
        }

        // Update status to stopping
        await updateCurrentMonkeyStatus(
            {
                isRunning: false,
                status: 'MONKEY_STOPPING',
                stopTime: new Date(),
                runId: currentRunId
            },
            'MONKEY_STOPPING',
            { 
                stopTime: new Date(),
                runId: currentRunId
            }
        );

        // Reset test status
        resetStatusObjects();

        // Send SIGTERM signal to trigger the cleanup handler in monkey_runner.js
        console.log(`[MonkeyController] Sending SIGTERM to monkey process ${monkeyProcess.pid}`);
        await monkeyProcess.kill('SIGTERM');
        
        // Set a timeout for force kill
        const killTimeout = setTimeout(() => {
            if (monkeyProcess) {
                console.log(`[MonkeyController] Forcefully killing monkey process ${monkeyProcess.pid}`);
                monkeyProcess.kill('SIGKILL');
                
                if (currentRunId) {
                    completeMonkeyTest(currentRunId, 'MONKEY_STOPPED', 1, 'Force killed after timeout');
                    
                    // Finalize the run after force kill
                    runIdStore.finalizeRun(currentRunId);
                }
                
                monkeyProcess = null;
                currentDeviceId = null;
            }
        }, 5000);
        
        // Listen for graceful exit
        monkeyProcess.once('exit', async () => {
            console.log(`[MonkeyController] Monkey process exited gracefully`);
            clearTimeout(killTimeout);
            
            if (currentRunId) {
                await completeMonkeyTest(currentRunId, 'MONKEY_STOPPED', 0, 'Graceful exit');
                
                // Finalize the run after graceful exit
                runIdStore.finalizeRun(currentRunId);
            }
            
            monkeyProcess = null;
            currentDeviceId = null;
        });

        if (res) {
            res.json({
                success: true,
                message: 'Monkey stopping...'
            });
        }
    } catch (error) {
        console.error('[MonkeyController] Error stopping monkey:', error);
        monkeyProcess = null;
        
        if (res) {
            res.status(500).json({
                success: false,
                error: '[MonkeyController] Error stopping monkey'
            });
        }
    }
};

/**
 * List all connected Android devices
 */
const listDevices = (req, res) => {
    console.log(`[MonkeyController] Listing devices with query params:`, req.query);
    
    // Access the product property directly from the environment variable
    const product = process.env.PRODUCT || req.query.product;
    console.log(`[MonkeyController] Using product: ${product || 'none'}`);
    
    exec('adb devices', (error, stdout, stderr) => {
        if (error) {
            console.error(`[MonkeyController] Error listing devices: ${error.message}`);
            return res.status(500).json({ 
                success: false, 
                message: 'Failed to list devices',
                error: error.message 
            });
        }
        
        if (stderr) {
            console.error(`[MonkeyController] ADB error: ${stderr}`);
        }
        
        // Parse the adb devices output
        const lines = stdout.trim().split('\n');
        const devices = [];
        
        // Skip the first line (header) and process the rest
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line) {
                const parts = line.split('\t');
                if (parts.length >= 2) {
                    const deviceId = parts[0].trim();
                    const status = parts[1].trim();
                    
                    // Only include devices that are "device" (online)
                    if (status === 'device') {
                        devices.push(deviceId);
                    }
                }
            }
        }
        
        console.log(`[MonkeyController] All available devices: ${devices.join(', ') || 'none'}`);

        // Apply product filtering if a product is specified in query params
        if (product) {
            console.log(`[MonkeyController] Filtering devices for product: ${product}`);
            
            try {
                const productConfig = loadProductConfig(product);
                console.log(`[MonkeyController] Product config loaded: ${JSON.stringify(productConfig)}`);
                
                // If there are allowed devices specified, filter the list
                if (productConfig.allowedDevices && productConfig.allowedDevices.length > 0) {
                    console.log(`[MonkeyController] Allowed devices for ${product}: ${productConfig.allowedDevices.join(', ')}`);
                    
                    const filteredDevices = devices.filter(deviceId => 
                        productConfig.allowedDevices.includes(deviceId)
                    );
                    
                    console.log(`[MonkeyController] Filtered devices for ${product}: ${filteredDevices.join(', ') || 'none'}`);
                    
                    return res.json({ 
                        success: true, 
                        devices: filteredDevices,
                        product: productConfig.name
                    });
                } else {
                    console.log(`[MonkeyController] No device filtering for ${product} (no allowed devices specified in config)`);
                }
            } catch (error) {
                console.error(`[MonkeyController] Error loading product config for ${product}:`, error);
            }
        } else {
            console.log(`[MonkeyController] No product specified, returning all devices`);
        }
        
        // Return all devices if no product filtering is applied
        res.json({ 
            success: true, 
            devices 
        });
    });
};

module.exports = {
    startMonkey,
    stopMonkey,
    getMonkeyStatus,
    listDevices
}; 
