const express = require('express');
const Run = require('../models/run');
const Screenshot = require('../models/Screenshot');
const path = require('path');
const fs = require('fs');
const { summarizeAppFromFile, getLatestLogFile } = require('../ai-summary');
const { updateTestStatus, getTestStatus, getAllTestStatuses } = require('../controllers/testStatusController');
const { cleanupOldData } = require('../cron/cleanupJob');

const router = express.Router();

// Test Status routes
router.post('/test-status', updateTestStatus);
router.get('/test-status/:runId', getTestStatus);
router.get('/test-statuses', getAllTestStatuses);

// Add test endpoint for cleanup job
router.post('/test-cleanup', async (req, res) => {
    try {
        const { daysToKeep = 1 } = req.body;
        console.log(`Manually triggering cleanup for data older than ${daysToKeep} days`);
        
        // Run the cleanup with specified days (default 1 for testing)
        await cleanupOldData(daysToKeep);
        
        res.json({ success: true, message: 'Cleanup job completed successfully' });
    } catch (error) {
        console.error('Error running manual cleanup:', error);
        res.status(500).json({ success: false, error: 'Cleanup job failed' });
    }
});

router.get('/runs', async (req, res) => {
    const { runId } = req.query; // Get runId from query parameters
    try {
        let runs;
        if (runId) {
            // Filter runs by runId
            runs = await Run.find({ runId });
        } else {
            // Fetch all runs if no runId is provided
            runs = await Run.find();
        }
        res.json(runs);
    } catch (err) {
        console.error('Error fetching runs:', err);
        res.status(500).send({ error: 'Failed to fetch runs' });
    }
});

router.post('/runs', async (req, res) => {
    try {

        console.log('Received data:', req.body);
        const run = new Run(req.body);
        console.log( `/images/dynamic_path/${path.basename(run.screenshotPath)}`);
        run.screenshotPath = `images/dynamic_path/${path.basename(run.screenshotPath)}`;
        await run.save();
        res.status(201).send(run);
    } catch (err) {
        console.error('Error saving data:', err);
        res.status(500).send({ error: 'Failed to save data' });
    }
});

// Get screenshots for a run
router.get('/screenshots/:runId', async (req, res) => {
    const screenshots = await Screenshot.find({ runId: req.params.runId });
    res.json(screenshots);
});

// AI Summary Endpoint
router.get('/ai-summary', async (req, res) => {
    const { runId } = req.query; // Get runId from query parameters
    try {
        console.log(`🗂  log file: ${runId}`);
        const logDir = `logs/${runId}`;
        const latestLog = getLatestLogFile(logDir); // Get the latest log file
        console.log(`🗂 Using latest log file: ${latestLog}`);
        const summary = await summarizeAppFromFile(latestLog); // Generate the AI summary
        res.json({ success: true, summary });
       
    } catch (error) {
        console.error('Error generating AI summary:', error);
        res.status(500).json({ success: false, error: 'Failed to generate AI summary' });
    }
});

router.get('/directories', (req, res) => {
    const parentDirectory = path.resolve(process.cwd(), '..');
    const imagesPath = path.join(parentDirectory, 'frontend/public/images');
    try {
        const directories = fs.readdirSync(imagesPath, { withFileTypes: true })
            .filter((dirent) => dirent.isDirectory())
            .map((dirent) => dirent.name); // Get only directory names
        res.json(directories);
    } catch (err) {
        console.error('Error fetching directories:', err);
        res.status(500).send({ error: 'Failed to fetch directories' });
    }
});


// API to update product-specific configurations
router.post('/update-config', async (req, res) => {
    const { product, configType, newConfig } = req.body; // Extract product, configType, and newConfig from the request body

    try {
        // Validate input
        if (!product || !configType || !newConfig) {
            return res.status(400).json({ success: false, error: 'Product, configType, and newConfig are required.' });
        }

        // Determine the config file to update
         let configFilePath = path.resolve(process.cwd(), `../src/config/${configType}.json`); // Use process.cwd() instead of __dirname
         console.log(`🗂 Original log directory: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: `Config file ${configType}.json not found.` });
        }

        // Read the existing config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the specific product's configuration
        configData[product] = {
            ...configData[product], // Preserve existing keys for the product
            ...newConfig // Override with new keys
        };

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(configData, null, 4), 'utf8');

        res.json({ success: true, message: `Configuration for ${product} updated successfully.` });
    } catch (error) {
        console.error('Error updating configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update configuration.' });
    }
});

router.post('/update-crash-config', async (req, res) => {
    const { product, newConfig } = req.body; // Extract product and newConfig from the request body

    try {
        // Validate input
        if (!product || !newConfig || !Array.isArray(newConfig)) {
            return res.status(400).json({ success: false, error: 'Product and newConfig (as an array) are required.' });
        }

        // Path to crash.json
        const configFilePath = path.resolve(process.cwd(), '../src/config/crash.json');
        console.log(`🗂 Crash config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Crash config file not found.' });
        }

        // Read the existing crash config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the specific product's configuration as an array
        configData[product] = newConfig;

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(configData, null, 4), 'utf8');

        res.json({ success: true, message: `Crash configuration for ${product} updated successfully.` });
    } catch (error) {
        console.error('Error updating crash configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update crash configuration.' });
    }
});


// Endpoint to update monkey configuration
router.post('/update-monkey-config', async (req, res) => {
    const { newConfig } = req.body; // Extract newConfig from the request body

    try {
        // Validate input
        if (!newConfig || typeof newConfig !== 'object') {
            return res.status(400).json({ success: false, error: 'newConfig (as an object) is required.' });
        }

        // Path to monkey_config.json
        const configFilePath = path.resolve(process.cwd(), '../backend/src/config/monkey_config.json');
        console.log(`🗂 Monkey config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Monkey config file not found.' });
        }

        // Read the existing monkey config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));

        // Update the global configuration
        const updatedConfig = {
            ...configData, // Preserve existing keys
            ...newConfig // Override with new keys
        };

        // Write the updated config back to the file
        fs.writeFileSync(configFilePath, JSON.stringify(updatedConfig, null, 4), 'utf8');

        res.json({ success: true, message: 'Monkey configuration updated successfully.' });
    } catch (error) {
        console.error('Error updating monkey configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to update monkey configuration.' });
    }
});

// Endpoint to get app configurations from app_config.json
router.get('/app-config', (req, res) => {
    try {
        // Path to app_config.json
        const configFilePath = path.resolve(process.cwd(), '../backend/src/config/app_config.json');
        
        console.log(`🗂 App config file path: ${configFilePath}`);

        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'App config file not found.' });
        }

        // Read the app config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        // Return the configurations
        res.json({ success: true, appConfigs: configData });
    } catch (error) {
        console.error('Error fetching app configurations:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch app configurations.' });
    }
});

// Endpoint to get specific configuration (screen_config, deeplink_config, app_config)
router.get('/get-config', (req, res) => {
    try {
        const { product, configType } = req.query;
        
        if (!product || !configType) {
            return res.status(400).json({ success: false, error: 'Product and configType are required.' });
        }
        
        // Path to the requested config file
        const configFilePath = path.resolve(process.cwd(), `../backend/src/config/${configType}.json`);
        
        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: `Config file ${configType}.json not found.` });
        }
        
        // Read the config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        // Return the product-specific configuration or an empty object if not found
        const productConfig = configData[product] || {};
        
        res.json({ success: true, config: productConfig });
    } catch (error) {
        console.error(`Error fetching ${req.query.configType} configuration:`, error);
        res.status(500).json({ success: false, error: `Failed to fetch ${req.query.configType} configuration.` });
    }
});

// Endpoint to get crash configuration
router.get('/get-crash-config', (req, res) => {
    try {
        const { product } = req.query;
        
        if (!product) {
            return res.status(400).json({ success: false, error: 'Product is required.' });
        }
        
        // Path to crash.json
        const configFilePath = path.resolve(process.cwd(), '../backend/src/config/crash.json');
        
        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Crash config file not found.' });
        }
        
        // Read the crash config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        // Return the product-specific crash configuration or an empty array if not found
        const productConfig = configData[product] || [];
        
        res.json({ success: true, config: productConfig });
    } catch (error) {
        console.error('Error fetching crash configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch crash configuration.' });
    }
});

// Endpoint to get monkey configuration
router.get('/get-monkey-config', (req, res) => {
    try {
        // Path to monkey_config.json
        const configFilePath = path.resolve(process.cwd(), '../backend/src/config/monkey_config.json');
        
        if (!fs.existsSync(configFilePath)) {
            return res.status(404).json({ success: false, error: 'Monkey config file not found.' });
        }
        
        // Read the monkey config file
        const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
        
        res.json({ success: true, config: configData });
    } catch (error) {
        console.error('Error fetching monkey configuration:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch monkey configuration.' });
    }
});

// Endpoint to get log files for a specific run
router.get('/logs/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        
        const logDir = path.resolve(process.cwd(), `../logs/${runId}`);
        console.log(`🗂 Log directory: ${logDir}`);

        if (!fs.existsSync(logDir)) {
            return res.status(404).json({ success: false, error: 'Log directory not found.' });
        }
        
        // Get all log files in the directory
        const logFiles = fs.readdirSync(logDir)
            .filter(file => file.endsWith('.txt'))
            .map(file => ({ 
                name: file,
                path: `${runId}/${file}`,
                size: fs.statSync(path.join(logDir, file)).size
            }));
        
        res.json({ success: true, logFiles });
    } catch (error) {
        console.error('Error fetching log files:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch log files.' });
    }
});

// Endpoint to download a specific log file
router.get('/logs/download/:runId/:filename', (req, res) => {
    try {
        const { runId, filename } = req.params;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const logFilePath = path.resolve(process.cwd(), `../logs/${runId}/${filename}`);
        
        if (!fs.existsSync(logFilePath)) {
            return res.status(404).json({ success: false, error: 'Log file not found.' });
        }
        
        res.download(logFilePath);
    } catch (error) {
        console.error('Error downloading log file:', error);
        res.status(500).json({ success: false, error: 'Failed to download log file.' });
    }
});

// Endpoint to view the content of a log file
router.get('/logs/view/:runId/:filename', (req, res) => {
    try {
        const { runId, filename } = req.params;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        const logFilePath = path.resolve(process.cwd(), `../logs/${runId}/${filename}`);
        
        if (!fs.existsSync(logFilePath)) {
            return res.status(404).json({ success: false, error: 'Log file not found.' });
        }
        
        // Read file content
        const content = fs.readFileSync(logFilePath, 'utf8');
        
        // Return the content as JSON
        res.json({ 
            success: true, 
            content 
        });
    } catch (error) {
        console.error('Error viewing log file:', error);
        res.status(500).json({ success: false, error: 'Failed to view log file.' });
    }
});

// Add endpoint to delete a specific run and its data
router.delete('/run/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        
        console.log(`Deleting run data for: ${runId}`);
        
        // Delete MongoDB records
        const deleteRunsResult = await Run.deleteMany({ runId });
        const deleteScreenshotsResult = await Screenshot.deleteMany({ runId });
        
        // Delete screenshot directory
        const screenshotDir = path.resolve(process.cwd(), '../frontend/public/images', runId);
        if (fs.existsSync(screenshotDir)) {
            fs.rmdirSync(screenshotDir, { recursive: true });
            console.log(`Deleted screenshot directory: ${screenshotDir}`);
        }
        
        // Delete log directory
        const logDir = path.resolve(process.cwd(), '../logs', runId);
        if (fs.existsSync(logDir)) {
            fs.rmdirSync(logDir, { recursive: true });
            console.log(`Deleted log directory: ${logDir}`);
        }
        
        res.json({ 
            success: true, 
            message: `Run ${runId} deleted successfully`,
            deletedData: {
                runs: deleteRunsResult.deletedCount,
                screenshots: deleteScreenshotsResult.deletedCount,
                screenshotDir: fs.existsSync(screenshotDir) ? 'Failed to delete' : 'Deleted',
                logDir: fs.existsSync(logDir) ? 'Failed to delete' : 'Deleted'
            }
        });
    } catch (error) {
        console.error(`Error deleting run ${req.params.runId}:`, error);
        res.status(500).json({ success: false, error: 'Failed to delete run data.' });
    }
});

// Add endpoint to delete ALL runs and their data
router.delete('/runs/all', async (req, res) => {
    try {
        console.log('Deleting ALL run data');
        
        // Get all directories to be deleted
        const parentDirectory = path.resolve(process.cwd(), '..');
        const imagesPath = path.join(parentDirectory, 'frontend/public/images');
        const allDirectories = [];
        
        try {
            const directories = fs.readdirSync(imagesPath, { withFileTypes: true })
                .filter((dirent) => dirent.isDirectory())
                .map((dirent) => dirent.name);
            
            allDirectories.push(...directories);
        } catch (err) {
            console.error('Error reading directories:', err);
            // Continue with deletion even if directory listing fails
        }
        
        // Delete ALL MongoDB records
        const deleteRunsResult = await Run.deleteMany({});
        const deleteScreenshotsResult = await Screenshot.deleteMany({});
        
        // Delete ALL screenshot directories
        let deletedScreenshotDirs = 0;
        for (const dir of allDirectories) {
            const screenshotDir = path.resolve(process.cwd(), '../frontend/public/images', dir);
            if (fs.existsSync(screenshotDir)) {
                try {
                    fs.rmdirSync(screenshotDir, { recursive: true });
                    console.log(`Deleted screenshot directory: ${screenshotDir}`);
                    deletedScreenshotDirs++;
                } catch (err) {
                    console.error(`Failed to delete screenshot directory: ${screenshotDir}`, err);
                }
            }
        }
        
        // Delete ALL log directories
        let deletedLogDirs = 0;
        const logsPath = path.join(parentDirectory, 'logs');
        if (fs.existsSync(logsPath)) {
            try {
                const logDirs = fs.readdirSync(logsPath, { withFileTypes: true })
                    .filter(dirent => dirent.isDirectory())
                    .map(dirent => dirent.name);
                
                for (const dir of logDirs) {
                    const logDir = path.join(logsPath, dir);
                    fs.rmdirSync(logDir, { recursive: true });
                    console.log(`Deleted log directory: ${logDir}`);
                    deletedLogDirs++;
                }
            } catch (err) {
                console.error('Error deleting log directories:', err);
            }
        }
        
        res.json({ 
            success: true, 
            message: 'All runs deleted successfully',
            deletedData: {
                runs: deleteRunsResult.deletedCount,
                screenshots: deleteScreenshotsResult.deletedCount,
                screenshotDirs: deletedScreenshotDirs,
                logDirs: deletedLogDirs
            }
        });
    } catch (error) {
        console.error('Error deleting all runs:', error);
        res.status(500).json({ success: false, error: 'Failed to delete all run data.' });
    }
});

// Add endpoint for viewing recordings in the browser
router.get('/recordings/view', (req, res) => {
    try {
        const { runId, filename } = req.query;
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required as query parameters.' });
        }
        
        // Generate the video source URL - encode the runId and filename for the API
        const videoSrc = `/api/recordings/${encodeURIComponent(runId)}/${encodeURIComponent(filename)}`;
        
        // Serve an HTML page with the video player
        const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Recording - ${runId}</title>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
            <style>
                body {
                    background-color: #f8f9fa;
                    padding: 20px;
                }
                .video-container {
                    max-width: 500px;
                    margin: 0 auto;
                    background: white;
                    border-radius: 8px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    padding: 20px;
                }
                video {
                    width: 100%;
                    max-height: 600px;
                    border-radius: 4px;
                    object-fit: contain;
                }
                h2 {
                    margin-bottom: 20px;
                    color: #333;
                }
                .back-link {
                    margin-top: 15px;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="video-container">
                    <h2>Screen Recording</h2>
                    <video controls autoplay>
                        <source src="${videoSrc}" type="video/mp4">
                        Your browser does not support the video tag.
                    </video>
                    <div class="d-flex justify-content-between mt-3">
                        <a href="${videoSrc}" download class="btn btn-primary">Download</a>
                        <button class="btn btn-secondary" onclick="window.close()">Close</button>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;
        
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    } catch (error) {
        console.error('Error serving video player page:', error);
        res.status(500).json({ success: false, error: 'Failed to serve video player page.' });
    }
});

// Add this endpoint to serve screen recordings
router.get('/recordings/:runId/:filename', (req, res) => {
    try {
        // Decode the URL parameters
        const runId = decodeURIComponent(req.params.runId);
        const filename = decodeURIComponent(req.params.filename);
        
        if (!runId || !filename) {
            return res.status(400).json({ success: false, error: 'Run ID and filename are required.' });
        }
        
        // Try several possible recording path locations
        const possiblePaths = [
            // Path directly in logs directory (relative path)
            path.resolve(process.cwd(), '../logs', runId, filename),
            // For cases where full absolute path was saved
            `/Users/anil-patidar/Desktop/Tools/smart-monkey/logs/${runId}/${filename}`
        ];
        
        // Try each possible path
        let recordingPath = null;
        for (const possiblePath of possiblePaths) {
            console.log(`Checking for recording at: ${possiblePath}`);
            if (fs.existsSync(possiblePath)) {
                recordingPath = possiblePath;
                console.log(`Found recording at: ${recordingPath}`);
                break;
            }
        }
        
        if (!recordingPath) {
            console.error(`Recording not found in any expected location for runId: ${runId}, filename: ${filename}`);
            return res.status(404).json({ success: false, error: 'Recording file not found in any expected location.' });
        }
        
        // Set appropriate content type for MP4 videos
        res.setHeader('Content-Type', 'video/mp4');
        
        // Stream the file instead of loading it all into memory
        const fileStream = fs.createReadStream(recordingPath);
        fileStream.pipe(res);
        
        fileStream.on('error', (error) => {
            console.error(`Error streaming file: ${error.message}`);
            if (!res.headersSent) {
                res.status(500).json({ success: false, error: 'Error streaming file.' });
            }
        });
    } catch (error) {
        console.error('Error serving recording file:', error);
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Failed to serve recording file.' });
        }
    }
});

// Add endpoint to download a complete report of a test run
router.get('/download-report/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required.' });
        }
        
        console.log(`Generating report for run: ${runId}`);
        
        // Check if the required directories exist
        const parentDirectory = path.resolve(process.cwd(), '..');
        const screenshotDir = path.join(parentDirectory, 'frontend/public/images', runId);
        const logDir = path.join(parentDirectory, 'logs', runId);
        
        if (!fs.existsSync(screenshotDir) && !fs.existsSync(logDir)) {
            return res.status(404).json({ 
                success: false, 
                error: 'No data found for this run ID.' 
            });
        }
        
        // Create a temporary zip file
        const archiver = require('archiver');
        const zipFileName = `${runId}_report.zip`;
        const zipFilePath = path.join(parentDirectory, 'temp', zipFileName);
        
        // Ensure temp directory exists
        const tempDir = path.join(parentDirectory, 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        
        // Create a file to stream archive data to
        const output = fs.createWriteStream(zipFilePath);
        const archive = archiver('zip', {
            zlib: { level: 9 } // Sets the compression level
        });
        
        // Listen for all archive data to be written
        output.on('close', function() {
            console.log(`Archive created: ${archive.pointer()} total bytes`);
            
            // Set headers for file download
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', `attachment; filename=${zipFileName}`);
            
            // Stream the file
            const fileStream = fs.createReadStream(zipFilePath);
            fileStream.pipe(res);
            
            // Clean up the temp file after it's been sent
            fileStream.on('end', () => {
                fs.unlinkSync(zipFilePath);
                console.log(`Temporary zip file deleted: ${zipFilePath}`);
            });
        });
        
        // Handle errors
        archive.on('error', function(err) {
            console.error('Error creating archive:', err);
            fs.unlink(zipFilePath, () => {}); // Clean up partial file
            res.status(500).json({ success: false, error: 'Failed to create report archive.' });
        });
        
        // Pipe archive data to the file
        archive.pipe(output);
        
        // Add screenshot directory to the archive if it exists
        if (fs.existsSync(screenshotDir)) {
            archive.directory(screenshotDir, 'screenshots');
        }
        
        // Add log directory to the archive if it exists
        if (fs.existsSync(logDir)) {
            archive.directory(logDir, 'logs');
        }
        
        // Add run data from MongoDB as JSON
        const runData = await Run.find({ runId }).lean();
        if (runData.length > 0) {
            archive.append(JSON.stringify(runData, null, 2), { name: 'run_data.json' });
        }
        
        // Finalize the archive
        archive.finalize();
        
    } catch (error) {
        console.error(`Error generating report for run ${req.params.runId}:`, error);
        res.status(500).json({ success: false, error: 'Failed to generate report.' });
    }
});

module.exports = router;