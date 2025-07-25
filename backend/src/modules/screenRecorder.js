const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// Store active recording processes by device ID
const activeRecordings = {};

/**
 * Check if device screen is on and unlocked
 * @param {string} deviceId - The ADB device ID
 * @returns {Promise<boolean>} - True if screen is on and unlocked
 */
async function isScreenUnlocked(deviceId) {
    return new Promise((resolve) => {
        exec(`adb -s ${deviceId} shell dumpsys window | grep -E 'mScreenState|mInteractive'`, (error, stdout) => {
            if (error) {
                console.error(`[ScreenRecorder] Error checking screen state: ${error.message}`);
                resolve(false);
                return;
            }
            const isOn = stdout.includes('SCREEN_STATE_ON');
            const isUnlocked = stdout.includes('mInteractive=true');
            resolve(isOn && isUnlocked);
        });
    });
}

/**
 * Wait for process to start and verify recording
 * @param {ChildProcess} process - The scrcpy process
 * @param {string} outputPath - Path to the output file
 * @returns {Promise<boolean>} - True if recording started successfully
 */
async function verifyRecordingStart(process, outputPath) {
    return new Promise((resolve) => {
        // Check for successful startup
        process.stderr.on('data', (data) => {
            const output = data.toString();
            if (output.includes('Recording started')) {
                resolve(true);
            }
        });

        // Check for immediate failure
        process.on('error', (error) => {
            console.error(`[ScreenRecorder] Process startup error: ${error.message}`);
            resolve(false);
        });

        process.on('exit', (code) => {
            if (code !== null && code !== 0) {
                console.error(`[ScreenRecorder] Process exited with code ${code}`);
                resolve(false);
            }
        });

        resolve(true);
    });
}

/**
 * Start screen recording for a specific device using scrcpy
 * @param {string} deviceId - The ADB device ID
 * @param {string} runId - The test run ID to use for the recording filename
 * @param {number} timeLimit - Max recording time in minutes (default: 60)
 * @returns {Promise<string>} - Path to the recording file
 */
async function startRecording(deviceId, runId, timeLimit = 60) {
    console.log(`[ScreenRecorder] Starting screen recording for device ${deviceId}`);
    
    try {
       
        // Create directory if it doesn't exist
        const logsDir = path.resolve(process.cwd(), 'logs', runId);
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }

        // Set output filename
        const outputFilename = path.join(logsDir, 'screen_recording.mp4');
        
        // Start recording with scrcpy
        const recordProcess =await spawn('scrcpy', [
            '--no-playback',
            '--print-fps',
            '--no-audio-playback',
            '--no-control',
            '--no-window',
            '--record', outputFilename,
            '--record-format', 'mp4',
            '--max-size', '1024',
            '--max-fps', '15',
            '--video-bit-rate', '2000000',
            '-s', deviceId
        ]);

        let stdout = '';
        let stderr = '';
        recordProcess.stdout.on('data', (data) => { stdout += data.toString(); });
        recordProcess.stderr.on('data', (data) => { stderr += data.toString(); });
        recordProcess.on('close', (code) => {
                 if (code !== 0) {
                  console.warn(`[ScreenRecorder] Spawned command exited with code ${code}: ${stderr}`);
                  }
                resolve(stdout);
        });
        recordProcess.on('error', (err) => {
                        reject(err);
        });
        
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
            console.log(`[ScreenRecorder] scrcpy info: ${data}`);
        });
        
        recordProcess.on('error', (error) => {
            console.error(`[ScreenRecorder] scrcpy process error: ${error.message}`);
            delete activeRecordings[deviceId];
        });

        recordProcess.on('exit', (code) => {
            if (code !== 0) {
                console.error(`[ScreenRecorder] scrcpy process exited with code ${code}`);
                delete activeRecordings[deviceId];
            }
        });
        
        // Set up a timer to stop recording after timeLimit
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
        // First check if scrcpy is installed
        const scrcpyCheck = await new Promise((resolve) => {
            exec('which scrcpy', (error) => {
                resolve(!error);
            });
        });

        if (!scrcpyCheck) {
            console.error('[ScreenRecorder] scrcpy not found in PATH');
            return false;
        }

        // Then check if device is connected and authorized
        const deviceCheck = await new Promise((resolve) => {
            exec(`adb -s ${deviceId} shell echo OK`, (error, stdout) => {
                if (error) {
                    console.error(`[ScreenRecorder] Device check error: ${error.message}`);
                    resolve(false);
                    return;
                }
                resolve(stdout.trim() === 'OK');
            });
        });

        if (!deviceCheck) {
            console.error('[ScreenRecorder] Device not connected or not authorized');
            return false;
        }

        // Check if device screen is on and unlocked
        const screenUnlocked = await isScreenUnlocked(deviceId);
        if (!screenUnlocked) {
            console.error('[ScreenRecorder] Device screen is locked or off');
            return false;
        }

        return true;
    } catch (error) {
        console.error(`[ScreenRecorder] Error checking recording support: ${error.message}`);
        return false;
    }
}

module.exports = {
    startRecording,
    stopRecording,
    isScreenRecordSupported
}; 