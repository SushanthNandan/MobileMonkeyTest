const express = require('express');
const Run = require('../models/run');
const Screenshot = require('../models/Screenshot');
const path = require('path');
const fs = require('fs');
const { summarizeAppFromFile, getLatestLogFile } = require('../ai-summary');

const router = express.Router();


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


module.exports = router;