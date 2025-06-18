const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// Store active recording processes by device ID
const activeRecordings = {};

/**
 * Start screen recording for a specific device using scrcpy
 * @param {string} deviceId - The ADB device ID
 * @param {string} runId - The test run ID to use for the recording filename
 * @param {number} timeLimit - Max recording time in minutes (default: 3)
 * @returns {Promise<string>} - Path to the recording file
 */
async function startRecording(deviceId, runId, timeLimit = 60) {
    // Create directory if it doesn't exist
    const logsDir = path.resolve(process.cwd(), 'logs', runId);
    if (!fs.existsSync(logsDir)) {
        fs.mkdirSync(logsDir, { recursive: true });
    }

    // Set output filename
    const outputFilename = path.join(logsDir, `screen_recording.mp4`);
    
    console.log(`[ScreenRecorder] Starting screen recording for device ${deviceId} with scrcpy`);
    
    try {
        // Kill any existing scrcpy instances for this device
        await new Promise((resolve) => {
            exec(`pkill -f "scrcpy.*-s ${deviceId}" || true`, (error) => {
                // Ignore errors as there might not be any process to kill
                resolve();
            });
        });
        
        // Start recording with scrcpy
        // Note: --no-display prevents showing the mirrored screen
        //       --max-size 1024 sets maximum screen dimension to 1024 (preserves aspect ratio)
        const recordProcess = spawn('scrcpy', [
            '--no-playback',
            '--no-audio-playback',
            '--no-control',
            '--no-window',
            '--record', outputFilename,
            '--record-format', 'mp4',
            '--max-size', '1024',
            '--video-bit-rate', '2000000',
            '-s', deviceId
        ]);
        
        // Store the process for later termination
        activeRecordings[deviceId] = {
            process: recordProcess,
            outputFilename,
            runId,
            startTime: new Date()
        };
        
        // Handle process events
        recordProcess.stdout.on('data', (data) => {
            console.log(`[ScreenRecorder] scrcpy output: ${data}`);
        });
        
        recordProcess.stderr.on('data', (data) => {
            console.log(`[ScreenRecorder] scrcpy info: ${data}`); // scrcpy logs to stderr even for non-errors
        });
        
        recordProcess.on('error', (error) => {
            console.error(`[ScreenRecorder] scrcpy process error: ${error.message}`);
        });
        
        // Set up a timer to stop recording after timeLimit (convert to ms)
        if (timeLimit > 0) {
            setTimeout(() => {
                if (activeRecordings[deviceId]) {
                    console.log(`[ScreenRecorder] Time limit reached for recording device ${deviceId}`);
                    stopRecording(deviceId).catch(err => {
                        console.error(`[ScreenRecorder] Error stopping recording after time limit: ${err.message}`);
                    });
                }
            }, timeLimit * 60 * 1000);
        }
        
        // Return the path where the recording will be saved
        return outputFilename;
    } catch (error) {
        console.error(`[ScreenRecorder] Failed to start screen recording: ${error.message}`);
        throw error;
    }
}

/**
 * Stop screen recording for a specific device
 * @param {string} deviceId - The ADB device ID
 * @returns {Promise<string|null>} - Path to the recording file or null if no recording was active
 */
async function stopRecording(deviceId) {
    if (!activeRecordings[deviceId]) {
        console.log(`[ScreenRecorder] ⚠️ No active recording found for device ${deviceId}`);
        return null;
    }
    
    const { process, outputFilename } = activeRecordings[deviceId];
    console.log(`[ScreenRecorder] Stopping screen recording for device ${deviceId}`);
    
    try {
        // Send SIGTERM to gracefully stop recording (scrcpy will finalize the mp4 file)
        process.kill('SIGTERM');
        
        // Also kill all scrcpy processes for this device as a backup
        await new Promise((resolve) => {
            exec(`pkill -f "scrcpy.*-s ${deviceId}" || true`, (error) => {
                // Ignore errors as the process might have already been killed
                resolve();
            });
        });
        
        // Give it a moment to properly finalize the video file
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Check if the file exists and has content
        if (fs.existsSync(outputFilename) && fs.statSync(outputFilename).size > 0) {
            console.log(`[ScreenRecorder] Recording saved successfully to ${outputFilename}`);
        } else {
            console.error(`[ScreenRecorder] Recording file was not created or is empty: ${outputFilename}`);
        }
        
        // Clean up
        delete activeRecordings[deviceId];
        
        return outputFilename;
    } catch (error) {
        console.error(`[ScreenRecorder] Failed to stop screen recording: ${error.message}`);
        delete activeRecordings[deviceId];
        return null;
    }
}

/**
 * Check if device supports screen recording via scrcpy
 * @param {string} deviceId - The ADB device ID
 * @returns {Promise<boolean>} - True if recording should be possible
 */
async function isScreenRecordSupported(deviceId) {
    try {
        // We'll check if the device is connected via ADB and is authorized
        return new Promise((resolve) => {
            exec(`adb -s ${deviceId} shell echo OK`, (error, stdout) => {
                if (error) {
                    console.error(`[ScreenRecorder] Device check error: ${error.message}`);
                    resolve(false);
                    return;
                }
                
                const output = stdout.trim();
                resolve(output === 'OK');
            });
        });
    } catch (error) {
        console.error(`[ScreenRecorder] Error checking device: ${error.message}`);
        return false;
    }
}

module.exports = {
    startRecording,
    stopRecording,
    isScreenRecordSupported
}; 