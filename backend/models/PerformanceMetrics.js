const mongoose = require('mongoose');

const MetricSchema = new mongoose.Schema({
    value: { type: Number, required: true },
    timestamp: { type: Date, required: true }
});

const ComparisonSchema = new mongoose.Schema({
    value: { type: Number, required: true },
    percentageDiff: { type: Number, required: true },
    isImprovement: { type: Boolean, required: true }
});

const PerformanceMetricsSchema = new mongoose.Schema({
    runId: { 
        type: String, 
        required: true,
        unique: true 
    },
    deviceId: { 
        type: String, 
        required: true 
    },
    metrics: {
        cpu: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        },
        memory: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        },
        frameRate: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        },
        batteryTemp: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        },
        networkRx: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        },
        networkTx: {
            min: { type: Number, required: true },
            max: { type: Number, required: true },
            avg: { type: Number, required: true },
            percentile99: { type: Number, required: true },
            comparison: {
                min: ComparisonSchema,
                max: ComparisonSchema,
                avg: ComparisonSchema,
                percentile99: ComparisonSchema
            }
        }
    },
    comparisonInfo: {
        numRunsCompared: { type: Number, required: true },
        comparedRunIds: [{ type: String }]
    },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('PerformanceMetrics', PerformanceMetricsSchema); 