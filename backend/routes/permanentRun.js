const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const path = require('path');

// Define PermanentRun Schema
const PermanentRunSchema = new mongoose.Schema({
    runId: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    savedBy: { type: String, required: true },
    product: { type: String, required: true },
    savedAt: { type: Date, default: Date.now }
});

const PermanentRun = mongoose.model('PermanentRun', PermanentRunSchema);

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