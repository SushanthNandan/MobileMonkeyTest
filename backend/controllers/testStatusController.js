const TestStatus = require('../models/TestStatus');

// Update or create test status
const updateTestStatus = async (req, res) => {
    try {
        const { runId, status, crashInfo } = req.body;
        
        if (!runId || !status) {
            return res.status(400).json({ 
                success: false, 
                message: 'Run ID and status are required' 
            });
        }
        
        // Find existing test status or create new one
        let testStatus = await TestStatus.findOne({ runId });
        
        if (!testStatus) {
            // If it's a new test, set the starting time
            testStatus = new TestStatus({
                runId,
                status,
                startTime: new Date(),
                timestamp: new Date()
            });
        } else {
            testStatus.status = status;
            testStatus.timestamp = new Date();
        }
        
        // If the test is ending (PASSED, FAILED, ABORTED), set end time and calculate duration
        if (['PASSED', 'FAILED', 'ABORTED'].includes(status)) {
            testStatus.endTime = new Date();
            
            if (testStatus.startTime) {
                testStatus.duration = testStatus.endTime - testStatus.startTime;
            }
        }
        
        // Add crash info if provided
        if (crashInfo) {
            testStatus.crashInfo = crashInfo;
        }
        
        await testStatus.save();
        
        res.json({
            success: true,
            message: `Test status updated to ${status}`,
            testStatus
        });
    } catch (error) {
        console.error('Error updating test status:', error);
        res.status(500).json({
            success: false,
            message: `Failed to update test status: ${error.message}`,
            error: error.message
        });
    }
};

// Get test status for a specific run
const getTestStatus = async (req, res) => {
    try {
        const { runId } = req.params;
        
        if (!runId) {
            return res.status(400).json({
                success: false,
                message: 'Run ID is required'
            });
        }
        
        const testStatus = await TestStatus.findOne({ runId });
        
        if (!testStatus) {
            return res.status(404).json({
                success: false,
                message: 'Test status not found'
            });
        }
        
        res.json({
            success: true,
            testStatus
        });
    } catch (error) {
        console.error('Error getting test status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get test status',
            error: error.message
        });
    }
};

// Get all test statuses, optionally filtered by status
const getAllTestStatuses = async (req, res) => {
    try {
        const { status } = req.query;
        
        let filter = {};
        if (status) {
            filter.status = status;
        }
        
        const testStatuses = await TestStatus.find(filter).sort({ timestamp: -1 });
        
        res.json({
            success: true,
            count: testStatuses.length,
            testStatuses
        });
    } catch (error) {
        console.error('Error getting test statuses:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get test statuses',
            error: error.message
        });
    }
};

module.exports = {
    updateTestStatus,
    getTestStatus,
    getAllTestStatuses
}; 