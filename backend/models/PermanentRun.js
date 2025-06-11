const mongoose = require('mongoose');

const PermanentRunSchema = new mongoose.Schema({
    runId: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    savedBy: { type: String, required: true },
    product: { type: String, required: true },
    savedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.PermanentRun || mongoose.model('PermanentRun', PermanentRunSchema); 