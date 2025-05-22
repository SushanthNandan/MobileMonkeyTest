const mongoose = require('mongoose');

const exceptionDataSchema = new mongoose.Schema({
    runId: {
        type: String,
        required: true,
        index: true
    },
    appVersion: {
        type: String,
        required: true
    },
    exceptions: [{
        log: {
            type: String,
            required: true
        },
        timestamp: {
            type: Date,
            default: Date.now
        },
        type: {
            type: String,
            enum: ['Exception', 'Fatal', 'jsExceptionHandler'],
            required: true
        },
        packageName: String,
        isNew: {
            type: Boolean,
            default: true
        }
    }]
}, {
    timestamps: true
});

// Create a compound index for efficient querying
exceptionDataSchema.index({ runId: 1, 'exceptions.log': 1 });

const ExceptionData = mongoose.model('ExceptionData', exceptionDataSchema);

module.exports = ExceptionData; 