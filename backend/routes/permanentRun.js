const express = require('express');
const router = express.Router();
const path = require('path');
const PermanentRun = require('../models/PermanentRun');

// Save a run permanently
router.post('/runs/:runId/save-permanent', async (req, res) => {
    try {
        const { runId } = req.params;
        const { label, savedBy, product } = req.body;

        if (!label || !savedBy || !product) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: label, savedBy, or product'
            });
        }

        // Check if run already exists
        const existingRun = await PermanentRun.findOne({ runId });
        if (existingRun) {
            return res.status(400).json({
                success: false,
                error: 'Run is already saved permanently'
            });
        }

        // Create new permanent run
        const permanentRun = new PermanentRun({
            runId,
            label,
            savedBy,
            product
        });

        await permanentRun.save();

        res.json({
            success: true,
            data: permanentRun
        });
    } catch (error) {
        console.error('Error saving run permanently:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Check if a run is permanent
router.get('/runs/:runId/permanent-status', async (req, res) => {
    try {
        const { runId } = req.params;
        const permanentRun = await PermanentRun.findOne({ runId });

        res.json({
            success: true,
            isPermanent: !!permanentRun,
            data: permanentRun
        });
    } catch (error) {
        console.error('Error checking permanent status:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all permanent runs
router.get('/permanent-runs', async (req, res) => {
    try {
        const permanentRuns = await PermanentRun.find({}).sort({ savedAt: -1 });
        res.json({
            success: true,
            data: permanentRuns
        });
    } catch (error) {
        console.error('Error fetching permanent runs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Delete a permanent run
router.delete('/runs/:runId/permanent', async (req, res) => {
    try {
        const { runId } = req.params;
        const result = await PermanentRun.deleteOne({ runId });

        if (result.deletedCount === 0) {
            return res.status(404).json({
                success: false,
                error: 'Permanent run not found'
            });
        }

        res.json({
            success: true,
            message: 'Permanent run deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting permanent run:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router; 