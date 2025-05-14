const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { runId } = require('../../src/modules/config');
const { loadAppConfig } = require('../../src/modules/appConfigLoader');
const { updateTestStatus } = require('../../src/modules/screenManager');

// Global state variables
let monkeyProcess = null;
let monkeyTimeout = 5; // Default timeout in minutes
let currentDeviceId = null; // Track the current device ID

// Load the app configuration for cleanup purposes
let packageName;
try {
    const { appConfig } = loadAppConfig();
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
            await updateTestStatus(dashboardStatus, dashboardData);
        } catch (error) {
            console.error(`Failed to update test status to ${dashboardStatus}:`, error);
        }
    }
};

/**
 * Update the current monkey status and optionally send a dashboard update
 */
const updateCurrentMonkeyStatus = async (statusUpdate, dashboardStatus, dashboardData) => {
    currentMonkeyStatus = { ...currentMonkeyStatus, ...statusUpdate };
    
    if (dashboardStatus) {
        try {
            await updateTestStatus(dashboardStatus, dashboardData);
        } catch (error) {
            console.error(`Failed to update monkey status to ${dashboardStatus}:`, error);
        }
    }
};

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
                return reject(new Error('Test metadata file not found'));
            }
            
            const testMetadata = JSON.parse(fs.readFileSync(testMetadataPath, 'utf8'));
            
            // Find the test
            const test = testMetadata.tests.find(t => t.id === testData.testId);
            if (!test) {
                return reject(new Error(`Test with ID ${testData.testId} not found`));
            }
            
            // Check if test file exists
            const testFilePath = path.join(__dirname, '../../', test.path);
            if (!fs.existsSync(testFilePath)) {
                return reject(new Error(`Test file not found at ${test.path}`));
            }
            
            console.log(`Running WebdriverIO test: ${test.name}`);
            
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
            
            console.log(`Starting WebdriverIO with spec: ${testFilePath}`);
            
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
                console.log(`WebdriverIO: ${dataStr}`);
            });
            
            wdioProcess.stderr.on('data', (data) => {
                const dataStr = data.toString();
                output += dataStr;
                console.error(`WebdriverIO error: ${dataStr}`);
            });
            
            wdioProcess.on('close', (code) => {
                console.log(`WebdriverIO test exited with code ${code}`);
                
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
                console.error(`WebdriverIO process error: ${error.message}`);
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
            console.error('Error in test setup:', error);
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
const configureAndStartMonkey = async (app, timeout, deviceId, testData) => {
    let homeDir = path.resolve(process.cwd(), '..');
    let resolvedLogDir = path.join(homeDir, 'src/monkey_runner.js');
    console.log(`Resolved Log Directory: ${resolvedLogDir}`);

    // If APK path is provided, uninstall existing app and install new APK
    if (testData && testData.apkPath) {
        try {
            // Get package name from the app config or use the app parameter
            
            // First try to uninstall the existing app
            console.log(`Attempting to uninstall existing app: ${packageName}`);
            

            try {
                await new Promise((resolve, reject) => {
                    exec(`adb -s ${deviceId} shell pm uninstall ${packageName}`, (error, stdout, stderr) => {
                        if (error) {
                            console.log(`App was not installed or could not be uninstalled: ${error.message}`);
                        } else {
                            console.log(`Successfully uninstalled existing app: ${stdout.trim()}`);
                        }
                        // Continue regardless of uninstall result
                        resolve();
                    });
                });
            } catch (uninstallError) {
                console.log(`Error during uninstall (continuing anyway): ${uninstallError}`);
            }
            
            // Now install the new APK
       
            // Resolve the path to the APK - assuming it's in a specific uploads directory
            const apkDir = path.join(homeDir, 'apk-builds');
            const apkPath = path.join(apkDir, testData.apkPath);
            console.log(`Installing APK: ${apkPath}`);

            await new Promise((resolve, reject) => {
                exec(`adb -s ${deviceId} install ${apkPath}`, (error, stdout, stderr) => {
                    if (error) {
                        console.error(`Failed to install APK: ${error.message}`);
                        reject(error);
                        return;
                    }
                    
                    if (stdout.includes('Success') || stdout.includes('success')) {
                        console.log(`Successfully installed APK: ${stdout.trim()}`);
                        resolve();
                    } else {
                        console.error(`Unexpected output from APK install: ${stdout}`);
                        reject(new Error(`Failed to install APK: ${stdout}`));
                    }
                });
            });
            
            console.log('APK installation complete, continuing with monkey test');
        } catch (error) {
            console.error(`Error handling APK installation: ${error.message}`);
            throw error; // Propagate error to caller
        }
    }

    // Start the monkey process
    monkeyProcess = spawn('node', [
        `${resolvedLogDir}`,
        `--app=${app}`,
        `--timeout=${timeout}`,
        `--device-id=${deviceId}`,
        `--APK_NAME=${testData?.apkPath || ''}`
    ]);

    // Initialize monkey status
    await updateCurrentMonkeyStatus(
        {
            isRunning: true,
            appName: app,
            deviceId: deviceId,
            startTime: new Date(),
            status: 'MONKEY_RUNNING'
        },
        'MONKEY_RUNNING',
        {
            app,
            deviceId,
            timeout: monkeyTimeout,
            startTime: new Date()
        }
    );

    // Handle process events
    monkeyProcess.stdout.on('data', (data) => {
        console.log(`Monkey stdout: ${data}`);
        //check if 'No activities found to run'
        if (data.toString().includes('No activities found to run')
                || data.toString().includes('Monkey aborted due to error')
                ) {
            stopMonkey();
        }
    });

    monkeyProcess.stderr.on('data', (data) => {
        console.error(`Monkey stderr: ${data}`);
    });

    setupMonkeyProcessListeners(app, deviceId);
    
    return monkeyProcess;
};

/**
 * Set up event listeners for the monkey process
 */
const setupMonkeyProcessListeners = (app, deviceId) => {
    monkeyProcess.on('close', (code) => {
        console.log(`Monkey process exited with code ${code}`);
        
        // Status update based on exit code
        const statusUpdate = {
            isRunning: false,
            endTime: new Date(),
            exitCode: code
        };
        
        if (code !== 0) {
            console.log(`Monkey process exited unexpectedly, performing cleanup...`);
             
            statusUpdate.status = 'MONKEY_CRASHED';
            updateCurrentMonkeyStatus(
                {
                    isRunning: false,
                    status: 'MONKEY_CRASHED',
                    exitCode: code,
                    endTime: new Date()
                },
                'MONKEY_CRASHED',
                { exitCode: code, endTime: new Date() }
            );
        } else {
            statusUpdate.status = 'PASSED';
            updateCurrentMonkeyStatus(
                {
                    isRunning: false,
                    status: 'PASSED',
                    exitCode: code,
                    endTime: new Date()
                },
                'PASSED',
                { exitCode: code, endTime: new Date() }
            );
        }
        
        monkeyProcess = null;
    });
};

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

    const { app, timeout, deviceId, runTest, testData } = req.body;
    
    if (!app) {
        return res.status(400).json({ success: false, message: 'App name is required' });
    }
    if (!deviceId) {
        return res.status(400).json({ success: false, message: 'Device ID is required' });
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

                console.log(`Running test ${testData.testId} before starting Monkey`);
            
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
                console.log('Test completed successfully:', testResult);
            } catch (error) {
                console.error('Test failed:', error);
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
        await configureAndStartMonkey(app, monkeyTimeout, deviceId, testData);
        
        res.json({ 
            success: true, 
            message: 'Monkey started successfully',
            pid: monkeyProcess.pid,
            timeout: monkeyTimeout
        });
    } catch (error) {
        console.error('Error starting monkey:', error);
        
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
    
    res.json({
        isRunning,
        pid,
        timeout: monkeyTimeout,
        runId: isRunning ? runId : null,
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

        // Update status to stopping
        await updateCurrentMonkeyStatus(
            {
                isRunning: false,
                status: 'MONKEY_STOPPING',
                stopTime: new Date()
            },
            'MONKEY_STOPPING',
            { stopTime: new Date() }
        );

        // Reset test status
        resetStatusObjects();

        // Send SIGTERM signal to trigger the cleanup handler in monkey_runner.js
        console.log(`Sending SIGTERM to monkey process ${monkeyProcess.pid}`);
        await monkeyProcess.kill('SIGTERM');
        
        // Set a timeout for force kill
        const killTimeout = setTimeout(() => {
            if (monkeyProcess) {
                console.log(`Forcefully killing monkey process ${monkeyProcess.pid}`);
                monkeyProcess.kill('SIGKILL');
                 
                updateCurrentMonkeyStatus(
                    {
                        isRunning: false,
                        status: 'MONKEY_STOPPED',
                        reason: 'Force killed after timeout'
                    },
                    'MONKEY_STOPPED',
                    {
                        reason: 'Force killed after timeout',
                        endTime: new Date()
                    }
                );
                
                monkeyProcess = null;
                currentDeviceId = null;
            }
        }, 5000);
        
        // Listen for graceful exit
        monkeyProcess.once('exit', () => {
            console.log(`Monkey process exited gracefully`);
            clearTimeout(killTimeout);
            
            updateCurrentMonkeyStatus(
                {
                    isRunning: false,
                    status: 'MONKEY_STOPPED',
                    reason: 'Graceful exit'
                },
                'MONKEY_STOPPED',
                {
                    reason: 'Graceful exit',
                    endTime: new Date()
                }
            );
            
            monkeyProcess = null;
            currentDeviceId = null;
        });

    } catch (error) {
        console.error('Error stopping monkey:', error);
        monkeyProcess = null;
    }
};

/**
 * List all connected Android devices
 */
const listDevices = (req, res) => {
    exec('adb devices', (error, stdout, stderr) => {
        if (error) {
            console.error(`Error listing devices: ${error.message}`);
            return res.status(500).json({ 
                success: false, 
                message: 'Failed to list devices',
                error: error.message 
            });
        }
        
        if (stderr) {
            console.error(`ADB error: ${stderr}`);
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
