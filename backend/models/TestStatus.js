const mongoose = require('mongoose');

const TestStatusSchema = new mongoose.Schema({
    runId: {
        type: String,
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: [
            // Test statuses
            'RUNNING', 
            'PASSED', 
            'FAILED', 
            'ABORTED',
            // Monkey statuses
            'MONKEY_YET_TO_START',
            'MONKEY_STARTING',
            'MONKEY_WAITING',
            'MONKEY_RUNNING',
            'MONKEY_STOPPING',
            'MONKEY_STOPPED',
            'MONKEY_CRASHED',
            'MONKEY_COMPLETED',
            'MONKEY_FAILED',
             'MONKEY_STARTUP_FAILED',
             'MONKEY_STOPPED_APP_IS_NOT_PRESENT_ON_DEVICE',
             'MONKEY_NO_ACTIVITIES_FOUND',
             'WebdriverIO_FAILED'

        ],
        default: 'RUNNING'
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    crashInfo: {
        type: mongoose.Schema.Types.Mixed, // Allow any structure
        default: null
    },
    duration: {
        type: Number, // Duration in milliseconds
        default: 0
    },
    startTime: {
        type: Date
    },
    endTime: {
        type: Date
    }
});

module.exports = mongoose.model('TestStatus', TestStatusSchema); 