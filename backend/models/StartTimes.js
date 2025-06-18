const mongoose = require('mongoose');

const StartTimesSchema = new mongoose.Schema({
    runId: { type: String, required: true },
    coldStartTime: {
        total: { type: Number }, // ms
        wait: { type: Number }   // ms
    },
    warmStartTime: {
        total: { type: Number }, // ms
        wait: { type: Number }   // ms
    },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('StartTimes', StartTimesSchema); 