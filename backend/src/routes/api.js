const express = require('express');
const router = express.Router();
const ExceptionData = require('../models/ExceptionData');

// ... existing routes ...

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
        const allExceptionData = await ExceptionData.find({});
        const exceptions = allExceptionData.reduce((acc, data) => {
            return acc.concat(data.exceptions);
        }, []);

        res.json({
            success: true,
            exceptions
        });
    } catch (error) {
        console.error('Error fetching all exceptions:', error);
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

// Get all exceptions with pagination and filtering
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

        res.json({
            success: true,
            data,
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

// Mark exceptions as reviewed
router.post('/exceptions/:runId/review', async (req, res) => {
    try {
        const { runId } = req.params;
        const { exceptionIds } = req.body;

        if (!Array.isArray(exceptionIds)) {
            return res.status(400).json({
                success: false,
                error: 'exceptionIds must be an array'
            });
        }

        await ExceptionData.updateOne(
            { runId },
            { 
                $set: {
                    'exceptions.$[elem].isNew': false
                }
            },
            {
                arrayFilters: [{ 'elem._id': { $in: exceptionIds } }]
            }
        );

        res.json({
            success: true,
            message: 'Exceptions marked as reviewed'
        });
    } catch (error) {
        console.error('Error updating exceptions:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update exceptions'
        });
    }
});

module.exports = router; 