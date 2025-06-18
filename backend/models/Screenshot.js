const mongoose = require('mongoose');

const ScreenshotSchema = new mongoose.Schema({
    runId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    path: { type: String, required: true },
    product: { type: String, required: true },
});

module.exports = mongoose.model('Screenshot', ScreenshotSchema);