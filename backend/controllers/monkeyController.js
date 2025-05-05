const { spawn, exec } = require('child_process');
let monkeyProcess = null;
let monkeyTimeout = 5; // Default timeout in minutes
const path = require('path');
const { runId } = require('../../src/modules/config'); // Adjust path as needed
const { loadAppConfig } = require('../../src/modules/appConfigLoader');

// Load the app configuration for cleanup purposes
let packageName;
try {
    const { appConfig } = loadAppConfig();
    packageName = appConfig ? appConfig.packageName : null;
} catch (error) {
    console.error('Error loading app config:', error);
    packageName = null;
}

const startMonkey = (req, res) => {
    try {
        if (monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'Monkey is already running' 
            });
        }

        const { app, timeout, deviceId } = req.body;
        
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
        
        let homeDir = path.resolve(process.cwd(), '..'); // Navigate to the home directory
        let resolvedLogDir = path.join(homeDir, 'src/monkey_runner.js'); // Append 'src' to the home directory path
        console.log(`Resolved Log Directory: ${resolvedLogDir}`);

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
                cleanupAfterExit();
            }
            
            monkeyProcess = null;
        });

        monkeyProcess.on('error', (error) => {
            console.error(`Monkey process error: ${error.message}`);
            cleanupAfterExit();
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
        res.status(500).json({ 
            success: false, 
            message: 'Failed to start monkey',
            error: error.message 
        });
    }
};

// Function to perform cleanup after monkey process exits
function cleanupAfterExit() {
    try {
        // Kill any zombie adb processes or other resources that might be left
        console.log('Performing cleanup after monkey process exit');
        
        // Clean up any potential zombies or orphaned processes
        exec('pkill -f "adb shell monkey"', (err, stdout, stderr) => {
            if (err) {
                // Don't worry about errors here, as the process might not exist
                console.log('No orphaned monkey processes found');
            } else {
                console.log('Cleaned up orphaned monkey processes');
            }
        });
        
        // Reset any app state using the correct package name if available
        if (packageName) {
            exec(`adb shell am force-stop ${packageName}`, (err) => {
                if (err) {
                    console.error(`Error stopping app ${packageName}:`, err);
                } else {
                    console.log(`Successfully stopped app ${packageName}`);
                }
            });
        }
        
    } catch (error) {
        console.error('Error in cleanup after exit:', error);
    }
}

const stopMonkey = (req, res) => {
    try {
        if (!monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'No monkey process is running' 
            });
        }

        // Send SIGTERM signal to trigger the cleanup handler in monkey_runner.js
        // This is better than just killing the process as it allows cleanup to run
        console.log(`Sending SIGTERM to monkey process ${monkeyProcess.pid} to trigger cleanup`);
        monkeyProcess.kill('SIGTERM');
        
        // Set a timeout to forcefully kill the process if it doesn't exit gracefully
        const killTimeout = setTimeout(() => {
            if (monkeyProcess) {
                console.log(`Forcefully killing monkey process ${monkeyProcess.pid}`);
                monkeyProcess.kill('SIGKILL');
                monkeyProcess = null;
            }
        }, 5000); // Wait 5 seconds before force killing
        
        // Listen for the actual exit
        monkeyProcess.once('exit', () => {
            console.log(`Monkey process exited gracefully`);
            clearTimeout(killTimeout);
            monkeyProcess = null;
        });

        res.json({ 
            success: true, 
            message: 'Monkey stopping, cleanup in progress' 
        });

    } catch (error) {
        console.error('Error stopping monkey:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to stop monkey',
            error: error.message 
        });
    }
};

const getMonkeyStatus = (req, res) => {
    try {
        res.json({
            success: true,
            isRunning: monkeyProcess !== null,
            pid: monkeyProcess ? monkeyProcess.pid : null,
            runId: monkeyProcess ? runId : null,
            timeout: monkeyTimeout // Return the test duration
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get monkey status',
            error: error.message
        });
    }
};

const listDevices = (req, res) => {
    exec('adb devices', (error, stdout, stderr) => {
        if (error) {
            return res.status(500).json({ success: false, message: 'Failed to list devices', error: stderr });
        }
        // Parse output
        const lines = stdout.split('\n').slice(1); // skip the first line
        const devices = lines
            .map(line => line.split('\t')[0].trim())
            .filter(id => id && id !== ''); // filter out empty lines
        res.json({ success: true, devices });
    });
};

module.exports = {
    startMonkey,
    stopMonkey,
    getMonkeyStatus,
    listDevices
}; 