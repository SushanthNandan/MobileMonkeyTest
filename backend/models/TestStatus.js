const mongoose = require('mongoose');

const TestStatusSchema = new mongoose.Schema({
    runId: {
        type: String,
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: ['RUNNING', 'PASSED', 'FAILED', 'ABORTED'],
        default: 'RUNNING'
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    crashInfo: {
        screen: String,
        crashText: String,
        detectedKeywords: [String],
        screenshotPath: String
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