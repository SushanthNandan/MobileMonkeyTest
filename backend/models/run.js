const mongoose = require('mongoose');

const RunSchema = new mongoose.Schema({
    runId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    cpu: { type: String, required: true },
    memory: { type: String, required: true },
    frameRate: { type: String, required: true },
    screenshotPath: { type: String, required: true },
    product: { type: String, required: true },
    coldStartTime: {
        total: { type: Number }, // ms
        wait: { type: Number }   // ms
    },
    warmStartTime: {
        total: { type: Number }, // ms
        wait: { type: Number }   // ms
    },
    batteryLevel: { type: String, required: true },
    batteryTemp: { type: String, required: true }, 
    networkRx: { type: String, required: true }, 
    networkTx: { type: String, required: true },   // average sent KB
    // average sent KB
    // average sent KB
    // average sent KB
    // Optionally, add summary fields for battery/network if needed
    // batteryLevelAvg: { type: Number },
    // batteryTempAvg: { type: Number },
    // networkRxAvg: { type: Number },
    // networkTxAvg: { type: Number },
});

module.exports = mongoose.model('Run', RunSchema);