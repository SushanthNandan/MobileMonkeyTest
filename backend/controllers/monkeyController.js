const { spawn, exec } = require('child_process');
let monkeyProcess = null;
const path = require('path');
const { runId } = require('../../src/modules/config'); // Adjust path as needed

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
        let homeDir = path.resolve(process.cwd(), '..'); // Navigate to the home directory
        let resolvedLogDir = path.join(homeDir, 'src/monkey_runner.js'); // Append 'src' to the home directory path
        console.log(`Resolved Log Directory: ${resolvedLogDir}`);

        // Start the monkey process
        monkeyProcess = spawn('node', [
            `${resolvedLogDir}`,
            `--app=${app}`,
            `--timeout=${timeout || 2}`,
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
            monkeyProcess = null;
        });

        res.json({ 
            success: true, 
            message: 'Monkey started successfully',
            pid: monkeyProcess.pid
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

const stopMonkey = (req, res) => {
    try {
        if (!monkeyProcess) {
            return res.status(400).json({ 
                success: false, 
                message: 'No monkey process is running' 
            });
        }

        // Kill the monkey process
        monkeyProcess.kill();
        monkeyProcess = null;

        res.json({ 
            success: true, 
            message: 'Monkey stopped successfully' 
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
            runId: monkeyProcess ? runId : null // Only send runId if running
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