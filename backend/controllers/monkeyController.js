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

// Track current test status
let currentTestStatus = {
    isRunning: false,
    type: null, // 'wdio' or 'monkey'
    testId: null,
    testName: null,
    startTime: null,
    status: null, // 'RUNNING', 'PASSED', 'FAILED', 'MONKEY_RUNNING', etc.
};

/**
 * Update the current test status and optionally send a dashboard update
 * @param {Object} statusUpdate - Status update object
 * @param {String} dashboardStatus - Status to update on the dashboard (optional)
 * @param {Object} dashboardData - Data to include in the dashboard update (optional)
 */
const updateCurrentTestStatus = async (statusUpdate, dashboardStatus, dashboardData) => {
    // Update the current test status
    currentTestStatus = {
        ...currentTestStatus,
        ...statusUpdate
    };
    
    // Update the dashboard if a status is provided
    if (dashboardStatus) {
        try {
            await updateTestStatus(dashboardStatus, dashboardData);
        } catch (error) {
            console.error(`Failed to update test status to ${dashboardStatus}:`, error);
        }
    }
};

/**
 * Run WebdriverIO test before starting Monkey
 * @param {Object} testData - Test data including testId and apkId
 * @returns {Promise<Object>} - Test result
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
            
            // Update current test status
            updateCurrentTestStatus(
                {
                    isRunning: true,
                    type: 'wdio',
                    testId: test.id,
                    testName: test.name,
                    startTime: new Date(),
                    status: 'RUNNING'
                },
                'RUNNING',
                {
                    testId: testData.testId,
                    testName: test.name,
                    startTime: new Date()
                }
            );
            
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
            
            // First check if device is available
            exec('adb devices', (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error checking devices: ${error.message}`);
                    
                    // Update current test status
                    updateCurrentTestStatus(
                        {
                            isRunning: false,
                            status: 'FAILED',
                            error: 'No devices available and error checking devices'
                        },
                        'FAILED',
                        {
                            testId: testData.testId,
                            testName: test.name,
                            error: 'No devices available and error checking devices',
                            endTime: new Date()
                        }
                    );
                    
                    return reject(new Error('No devices available and error checking devices'));
                }

                const devices = stdout.trim().split('\n').slice(1)
                    .map(line => line.split('\t')[0].trim())
                    .filter(id => id && id !== '');
                
                if (devices.length === 0) {
                    console.log('No devices found');
                    
                    // Update current test status
                    updateCurrentTestStatus(
                        {
                            isRunning: false,
                            status: 'FAILED',
                            error: 'No devices found'
                        },
                        'FAILED',
                        {
                            testId: testData.testId,
                            testName: test.name,
                            error: 'No devices found',
                            endTime: new Date()
                        }
                    );
                    
                    return reject(new Error('No devices found'));
                }
                
                // Try to run with WebdriverIO
                try {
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
                            // Update current test status
                            updateCurrentTestStatus(
                                {
                                    isRunning: false,
                                    status: 'PASSED'
                                },
                                'PASSED',
                                {
                                    testId: testData.testId,
                                    testName: test.name,
                                    endTime: new Date()
                                }
                            );
                            
                            resolve({
                                success: true,
                                message: `Test "${test.name}" completed successfully`,
                                test
                            });
                        } else {
                            // Update current test status
                            updateCurrentTestStatus(
                                {
                                    isRunning: false,
                                    status: 'FAILED',
                                    error: `WebdriverIO test failed with exit code ${code}`
                                },
                                'FAILED',
                                {
                                    testId: testData.testId,
                                    testName: test.name,
                                    error: `WebdriverIO test failed with exit code ${code}`,
                                    errorOutput: output,
                                    endTime: new Date()
                                }
                            );
                            
                            reject(new Error(`WebdriverIO test failed with exit code ${code}. Output: ${output}`));
                        }
                    });
                    
                    wdioProcess.on('error', (error) => {
                        console.error(`WebdriverIO process error: ${error.message}`);
                        
                        // Update current test status
                        updateCurrentTestStatus(
                            {
                                isRunning: false,
                                status: 'FAILED',
                                error: `WebdriverIO process error: ${error.message}`
                            },
                            'FAILED',
                            {
                                testId: testData.testId,
                                testName: test.name,
                                error: `WebdriverIO process error: ${error.message}`,
                                endTime: new Date()
                            }
                        );
                        
                        reject(error);
                    });
                } catch (error) {
                    console.error('Error running WebdriverIO test:', error);
                    
                    // Update current test status
                    updateCurrentTestStatus(
                        {
                            isRunning: false,
                            status: 'FAILED',
                            error: `Error running WebdriverIO test: ${error.message}`
                        },
                        'FAILED',
                        {
                            testId: testData.testId,
                            testName: test.name,
                            error: `Error running WebdriverIO test: ${error.message}`,
                            endTime: new Date()
                        }
                    );
                    
                    reject(error);
                }
            });
            
        } catch (error) {
            console.error('Error in test setup:', error);
            
            // Update current test status if test was found
            if (test) {
                updateCurrentTestStatus(
                    {
                        isRunning: false,
                        status: 'FAILED',
                        error: `Error in test setup: ${error.message}`
                    },
                    'FAILED',
                    {
                        testId: testData.testId,
                        testName: test.name,
                        error: `Error in test setup: ${error.message}`,
                        endTime: new Date()
                    }
                );
            }
            
            reject(error);
        }
    });
};

/**
 * Helper function to perform cleanup after unexpected exits
 * @param {string} deviceId - The device ID to target for cleanup
 */
function cleanupAfterExit(deviceId) {
    try {
        console.log('Performing cleanup...');
        
        // Only proceed if we have a device ID
        if (!deviceId) {
            console.error('No device ID provided for cleanup, skipping ADB commands');
            return;
        }
        
        // Clear any dangling ADB processes or app processes
        if (packageName) {
            console.log(`Attempting to force-stop app: ${packageName} on device ${deviceId}`);
            exec(`adb -s ${deviceId} shell am force-stop ${packageName}`, (error) => {
                if (error) {
                    console.error(`Error force-stopping app: ${error.message}`);
                }
            });
        }
        
        // Kill any existing monkey processes
        exec(`adb -s ${deviceId} shell pkill monkey`, (error) => {
            if (error) {
                console.error(`Error killing monkey: ${error.message}`);
            }
        });
        
    } catch (error) {
        console.error(`Error during cleanup: ${error.message}`);
    }
}

/**
 * Start the monkey testing process
 */
const startMonkey = async (req, res) => {
    try {
        if (monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'Monkey is already running' 
            });
        }

        const { app, timeout, deviceId, runTest, testData } = req.body;
        
        if (!app) {
            return res.status(400).json({ 
                success: false, 
                message: 'App name is required' 
            });
        }
        if (!deviceId) {
            return res.status(400).json({ success: false, message: 'Device ID is required' });
        }
        
        // Store the timeout for status reporting
        monkeyTimeout = parseInt(timeout) || 5;
        
        // Store the current device ID for cleanup
        currentDeviceId = deviceId;

        // Update test status to indicate Monkey is starting
        await updateCurrentTestStatus(
            {
                isRunning: true,
                type: 'monkey',
                testName: `Monkey Test (${app})`,
                startTime: new Date(),
                status: 'MONKEY_STARTING'
            },
            'MONKEY_STARTING',
            {
                app,
                deviceId,
                timeout: monkeyTimeout,
                startTime: new Date()
            }
        );
        
        // Run test if requested
        if (runTest && testData && testData.testId) {
            try {
                console.log(`Running test ${testData.testId} before starting Monkey`);
                
                // Add device ID to test data
                testData.deviceId = deviceId;
                
                // Update current test status for WebdriverIO test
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
                
                // Update test status to indicate Monkey failed to start due to test failure
                await updateCurrentTestStatus(
                    {
                        isRunning: false,
                        type: 'monkey',
                        status: 'MONKEY_FAILED'
                    },
                    'MONKEY_FAILED',
                    {
                        reason: 'Test failed before Monkey could start',
                        error: error.message,
                        endTime: new Date()
                    }
                );
                
                return res.status(500).json({
                    success: false,
                    message: 'Test failed, Monkey not started',
                    error: error.message
                });
            }
        }
        
        let homeDir = path.resolve(process.cwd(), '..'); // Navigate to the home directory
        let resolvedLogDir = path.join(homeDir, 'src/monkey_runner.js'); // Append 'src' to the home directory path
        console.log(`Resolved Log Directory: ${resolvedLogDir}`);

        // Update test status to indicate Monkey is running
        await updateCurrentTestStatus(
            {
                isRunning: true,
                type: 'monkey',
                testId: null,
                testName: `Monkey Test (${app})`,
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

        // Start the monkey process
        monkeyProcess = spawn('node', [
            `${resolvedLogDir}`,
            `--app=${app}`,
            `--timeout=${monkeyTimeout}`,
            `--device-id=${deviceId}`
        ]);

        // Handle process events
        monkeyProcess.stdout.on('data', (data) => {
            console.log(`Monkey stdout: ${data}`);
        });

        monkeyProcess.stderr.on('data', (data) => {
            console.error(`Monkey stderr: ${data}`);
        });

        monkeyProcess.on('close', (code) => {
            console.log(`Monkey process exited with code ${code}`);
            
            // If the process exited unexpectedly (non-zero exit code)
            if (code !== 0) {
                console.log(`Monkey process exited unexpectedly with code ${code}, performing cleanup...`);
                // Perform any necessary cleanup here
                cleanupAfterExit(deviceId);
                
                // Update current test status
                updateCurrentTestStatus(
                    {
                        isRunning: false,
                        status: 'MONKEY_CRASHED',
                        endTime: new Date(),
                        exitCode: code
                    },
                    'MONKEY_CRASHED',
                    {
                        exitCode: code,
                        endTime: new Date()
                    }
                );
            } else {
                // Update current test status
                updateCurrentTestStatus(
                    {
                        isRunning: false,
                        status: 'MONKEY_COMPLETED',
                        endTime: new Date(),
                        exitCode: code
                    },
                    'MONKEY_COMPLETED',
                    {
                        exitCode: code,
                        endTime: new Date()
                    }
                );
            }
            
            monkeyProcess = null;
        });

        monkeyProcess.on('error', (error) => {
            console.error(`Monkey process error: ${error.message}`);
            cleanupAfterExit(deviceId);
            
            // Update current test status
            updateCurrentTestStatus(
                {
                    isRunning: false,
                    status: 'MONKEY_FAILED',
                    endTime: new Date(),
                    error: error.message
                },
                'MONKEY_FAILED',
                {
                    error: error.message,
                    endTime: new Date()
                }
            );
            
            monkeyProcess = null;
        });

        res.json({ 
            success: true, 
            message: 'Monkey started successfully',
            pid: monkeyProcess.pid,
            timeout: monkeyTimeout
        });

    } catch (error) {
        console.error('Error starting monkey:', error);
        
        // Update test status to indicate Monkey failed to start
        updateCurrentTestStatus(
            {
                isRunning: false,
                status: 'MONKEY_FAILED',
                error: error.message
            },
            'MONKEY_FAILED',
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
    const isRunning = monkeyProcess !== null;
    const pid = isRunning ? monkeyProcess.pid : null;
    
    // Return enhanced status object that includes WebDriver test status
    res.json({
        isRunning,
        pid,
        timeout: monkeyTimeout,
        runId: isRunning ? runId : null,
        testStatus: currentTestStatus // Include current test status
    });
};

/**
 * Stop the currently running monkey process
 */
const stopMonkey = (req, res) => {
    try {
        if (!monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'No monkey process is running' 
            });
        }

        // Update current test status
        updateCurrentTestStatus(
            {
                isRunning: false,
                status: 'MONKEY_STOPPING',
                stopTime: new Date()
            }
        );

        // Send SIGTERM signal to trigger the cleanup handler in monkey_runner.js
        // This is better than just killing the process as it allows cleanup to run
        console.log(`Sending SIGTERM to monkey process ${monkeyProcess.pid} to trigger cleanup`);
        monkeyProcess.kill('SIGTERM');
        
        // Set a timeout to forcefully kill the process if it doesn't exit gracefully
        const killTimeout = setTimeout(() => {
            if (monkeyProcess) {
                console.log(`Forcefully killing monkey process ${monkeyProcess.pid}`);
                monkeyProcess.kill('SIGKILL');
                
                // Clean up any lingering processes
                if (currentDeviceId) {
                    cleanupAfterExit(currentDeviceId);
                }
                
                // Update current test status for force kill
                updateCurrentTestStatus(
                    {
                        status: 'MONKEY_STOPPED',
                        reason: 'Force killed after timeout'
                    }
                );
                
                monkeyProcess = null;
                currentDeviceId = null; // Reset device ID
            }
        }, 5000); // Wait 5 seconds before force killing
        
        // Listen for the actual exit
        monkeyProcess.once('exit', () => {
            console.log(`Monkey process exited gracefully`);
            clearTimeout(killTimeout);
            
            // Clean up any lingering processes
            if (currentDeviceId) {
                cleanupAfterExit(currentDeviceId);
            }
            
            // Update current test status for graceful exit
            updateCurrentTestStatus(
                {
                    status: 'MONKEY_STOPPED',
                    reason: 'Graceful exit'
                }
            );
            
            monkeyProcess = null;
            currentDeviceId = null; // Reset device ID
        });

        res.json({ 
            success: true, 
            message: 'Monkey stopping, cleanup in progress' 
        });

    } catch (error) {
        console.error('Error stopping monkey:', error);
        
        // Try to clean up anyway
        if (currentDeviceId) {
            cleanupAfterExit(currentDeviceId);
        }
        
        // Update current test status for error
        updateCurrentTestStatus(
            {
                isRunning: false,
                status: 'MONKEY_FAILED',
                error: `Error stopping monkey: ${error.message}`
            }
        );
        
        res.status(500).json({ 
            success: false, 
            message: 'Failed to stop monkey',
            error: error.message 
        });
    }
};

/**
 * List all connected Android devices
 */
const listDevices = (req, res) => {
    try {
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
    } catch (error) {
        console.error('Error listing devices:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to list devices',
            error: error.message 
        });
    }
};

module.exports = {
    startMonkey,
    stopMonkey,
    getMonkeyStatus,
    listDevices
}; 
