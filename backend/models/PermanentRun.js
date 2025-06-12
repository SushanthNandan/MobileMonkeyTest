const mongoose = require('mongoose');

const PermanentRunSchema = new mongoose.Schema({
    runId: { 
        type: String, 
        required: true,
        unique: true 
    },
    label: { 
        type: String, 
        required: true 
    },
    savedBy: { 
        type: String, 
        required: true 
    },
    savedAt: { 
        type: Date, 
        default: Date.now 
    },
    product: { 
        type: String, 
        required: true 
    }
});

module.exports = mongoose.model('PermanentRun', PermanentRunSchema); 