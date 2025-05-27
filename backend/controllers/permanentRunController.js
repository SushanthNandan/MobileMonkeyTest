const PermanentRun = require('../models/PermanentRun');
const Run = require('../models/run');
const axios = require('axios');
const config = require('../config');

const saveRun = async (req, res) => {
    try {
        const { runId } = req.body;
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required' });
        }

        // Check if run exists
        const runData = await Run.find({ runId });
        if (!runData || runData.length === 0) {
            return res.status(404).json({ success: false, error: 'Run not found' });
        }

        // Check if run is already saved
        const existingSavedRun = await PermanentRun.findOne({ runId });
        if (existingSavedRun) {
            return res.status(400).json({ success: false, error: 'Run is already saved' });
        }

        // Save the run
        const savedRun = await new PermanentRun({ runId, savedAt: new Date() }).save();

        // Calculate performance metrics for the saved run
        try {
            const port = process.env.PORT || 5002;
            const apiUrl = process.env.REACT_APP_API_URL || `http://permanentruncontroller.js.wrong.url:${port}`;
            await axios.post(`${apiUrl}/api/performance-metrics/calculate/${runId}`);
        } catch (error) {
            console.error('Error calculating performance metrics:', error);
            // Don't fail the save operation if metrics calculation fails
        }

        res.json({ success: true, data: savedRun });
    } catch (error) {
        console.error('Error saving run:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

const getSavedRuns = async (req, res) => {
    try {
        const savedRuns = await PermanentRun.find({}).sort({ savedAt: -1 });
        res.json({ success: true, data: savedRuns });
    } catch (error) {
        console.error('Error getting saved runs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

module.exports = {
    saveRun,
    getSavedRuns
}; 