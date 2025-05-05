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
            'MONKEY_STARTING',
            'MONKEY_RUNNING',
            'MONKEY_STOPPING',
            'MONKEY_STOPPED',
            'MONKEY_CRASHED',
            'MONKEY_COMPLETED',
            'MONKEY_FAILED',
            'MONKEY_ERROR'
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