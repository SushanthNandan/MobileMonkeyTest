const express = require('express');
const router = express.Router();
const ExceptionData = require('../models/ExceptionData');

// Get exceptions for a specific run
router.get('/exceptions/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        const exceptionData = await ExceptionData.findOne({ runId });
        
        if (!exceptionData) {
            return res.json({
                success: true,
                exceptions: []
            });
        }

        res.json({
            success: true,
            exceptions: exceptionData.exceptions
        });
    } catch (error) {
        console.error('Error fetching exceptions:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch exceptions'
        });
    }
});

// Get all exceptions (for overview)
router.get('/exceptions', async (req, res) => {
    try {
        const { page = 1, limit = 10, type, appVersion, isNew } = req.query;
        const skip = (page - 1) * limit;

        // Build query filters
        const filter = {};
        if (type) filter['exceptions.type'] = type;
        if (appVersion) filter.appVersion = appVersion;
        if (isNew !== undefined) filter['exceptions.isNew'] = isNew === 'true';

        const [data, total] = await Promise.all([
            ExceptionData.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(parseInt(limit)),
            ExceptionData.countDocuments(filter)
        ]);

        const exceptions = data.reduce((acc, doc) => {
            return acc.concat(doc.exceptions);
        }, []);

        res.json({
            success: true,
            exceptions,
            total,
            page: parseInt(page),
            totalPages: Math.ceil(total / limit)
        });
    } catch (error) {
        console.error('Error fetching exceptions:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch exceptions'
        });
    }
});

// Mark exception as reviewed
router.post('/exceptions/:exceptionId/review', async (req, res) => {
    try {
        const { exceptionId } = req.params;
        const result = await ExceptionData.updateOne(
            { "exceptions._id": exceptionId },
            { $set: { "exceptions.$.isNew": false } }
        );

        if (result.modifiedCount === 0) {
            return res.status(404).json({
                success: false,
                error: 'Exception not found'
            });
        }

        res.json({
            success: true,
            message: 'Exception marked as reviewed'
        });
    } catch (error) {
        console.error('Error marking exception as reviewed:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to mark exception as reviewed'
        });
    }
});

module.exports = router; 