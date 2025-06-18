const PerformanceMetrics = require('../models/PerformanceMetrics');
const Run = require('../models/run');
const PermanentRun = require('../models/PermanentRun');

// Helper function to calculate percentile
const calculatePercentile = (arr, p) => {
    if (arr.length === 0) return 0;
    const sorted = arr.slice().sort((a, b) => a - b);
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
        return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    } else {
        return sorted[base];
    }
};

// Helper function to calculate metrics for a single metric type
const calculateMetricsForType = (data, metricName = 'unknown') => {
    console.log(`Calculating metrics for ${metricName}:`, {
        inputLength: data.length,
        sampleInput: data.slice(0, 3),
        inputTypes: data.slice(0, 3).map(d => typeof d)
    });
    
    const values = data.map(Number).filter(val => !isNaN(val));
    console.log(`After filtering for ${metricName}:`, {
        validValues: values.length,
        sampleValues: values.slice(0, 3)
    });
    
    if (values.length === 0) {
        console.log(`No valid values found for ${metricName}, returning zeros`);
        // Return default values when no data is available
        return {
            min: 0,
            max: 0,
            avg: 0,
            percentile99: 0
        };
    }

    const result = {
        min: Math.min(...values),
        max: Math.max(...values),
        avg: values.reduce((a, b) => a + b, 0) / values.length,
        percentile99: calculatePercentile(values, 0.99)
    };
    
    console.log(`Calculated metrics for ${metricName}:`, result);
    return result;
};

// Helper function to calculate comparison
const calculateComparison = (current, previous, isHigherBetter) => {
    if (!previous) return null;
    
    const percentageDiff = ((current - previous) / previous) * 100;
    const isImprovement = isHigherBetter ? 
        percentageDiff > 0 : // For metrics where higher is better (frame rate)
        percentageDiff < 0;  // For metrics where lower is better (CPU, memory, etc.)

    return {
        value: current,
        percentageDiff,
        isImprovement
    };
};

// Helper function to extract device ID from run ID
const extractDeviceId = (runId) => {
    const parts = runId.split('_');
    if (parts.length >= 4) {
        return parts[3]; // Based on format: monkey_run_MM-DD-YYYY--HH-mm-SS_deviceId_appName
    }
    return null;
};

// Calculate and store performance metrics for a run
const calculatePerformanceMetrics = async (req, res) => {
    try {
        const { runId } = req.params;
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required' });
        }

        // Get the device ID from the run ID
        const deviceId = extractDeviceId(runId);
        if (!deviceId) {
            return res.status(400).json({ success: false, error: 'Could not extract device ID from run ID' });
        }

        // Helper function to parse CPU values (removes % and converts to number)
        const parseCpuValue = (cpuStr) => {
            if (!cpuStr || cpuStr === 'N/A') return null;
            const numStr = cpuStr.toString().replace('%', '');
            const num = parseFloat(numStr);
            return isNaN(num) ? null : num;
        };

        // Helper function to parse memory values (removes MB and converts to number)
        const parseMemoryValue = (memStr) => {
            if (!memStr || memStr === 'N/A') return null;
            const numStr = memStr.toString().replace(' MB', '').replace('MB', '');
            const num = parseFloat(numStr);
            return isNaN(num) ? null : num;
        };

        // Helper function to parse frame rate values (removes % and converts to number)
        const parseFrameRateValue = (frameStr) => {
            if (!frameStr || frameStr === 'N/A') return null;
            const numStr = frameStr.toString().replace('%', '');
            const num = parseFloat(numStr);
            return isNaN(num) ? null : num;
        };

        // Get current run data
        const runData = await Run.find({ runId }).sort({ timestamp: 1 });
        if (!runData || runData.length === 0) {
            return res.status(404).json({ success: false, error: 'Run data not found' });
        }

        console.log(`Processing ${runData.length} data points for run ${runId}`);

        // Get previous permanent runs for the same device
        const permanentRuns = await PermanentRun.find({}).sort({ savedAt: -1 }).limit(5);
        const previousRunIds = permanentRuns.map(run => run.runId);
        
        // Get data for previous runs
        const previousRunsData = await Promise.all(
            previousRunIds.map(async (prevRunId) => {
                const prevDeviceId = extractDeviceId(prevRunId);
                if (prevDeviceId === deviceId) {
                    return Run.find({ runId: prevRunId }).sort({ timestamp: 1 });
                }
                return null;
            })
        );

        // Filter out null values and empty arrays
        const validPreviousRuns = previousRunsData.filter(data => data && data.length > 0);

        // Calculate metrics for current run
        const metrics = {
            cpu: calculateMetricsForType(runData.map(d => parseCpuValue(d.cpu)).filter(val => val !== null), 'cpu'),
            memory: calculateMetricsForType(runData.map(d => parseMemoryValue(d.memory)).filter(val => val !== null), 'memory'),
            frameRate: calculateMetricsForType(runData.map(d => parseFrameRateValue(d.frameRate)).filter(val => val !== null), 'frameRate'),
            batteryTemp: calculateMetricsForType(runData.map(d => d.batteryTemp).filter(val => val !== 'N/A'), 'batteryTemp'),
            networkRx: calculateMetricsForType(runData.map(d => {
                if (d.networkRx && d.networkRx !== 'N/A') {
                    return parseFloat(d.networkRx.toString().replace(' KB', ''));
                }
                return null;
            }).filter(val => val !== null), 'networkRx'),
            networkTx: calculateMetricsForType(runData.map(d => {
                if (d.networkTx && d.networkTx !== 'N/A') {
                    return parseFloat(d.networkTx.toString().replace(' KB', ''));
                }
                return null;
            }).filter(val => val !== null), 'networkTx')
        };

        // Calculate average metrics for previous runs
        const previousMetrics = validPreviousRuns.map(prevRun => ({
            cpu: calculateMetricsForType(prevRun.map(d => parseCpuValue(d.cpu)).filter(val => val !== null)),
            memory: calculateMetricsForType(prevRun.map(d => parseMemoryValue(d.memory)).filter(val => val !== null)),
            frameRate: calculateMetricsForType(prevRun.map(d => parseFrameRateValue(d.frameRate)).filter(val => val !== null)),
            batteryTemp: calculateMetricsForType(prevRun.map(d => d.batteryTemp).filter(val => val !== 'N/A')),
            networkRx: calculateMetricsForType(prevRun.map(d => {
                if (d.networkRx && d.networkRx !== 'N/A') {
                    return parseFloat(d.networkRx.toString().replace(' KB', ''));
                }
                return null;
            }).filter(val => val !== null)),
            networkTx: calculateMetricsForType(prevRun.map(d => {
                if (d.networkTx && d.networkTx !== 'N/A') {
                    return parseFloat(d.networkTx.toString().replace(' KB', ''));
                }
                return null;
            }).filter(val => val !== null))
        }));

        // Calculate 99th percentile baseline from previous runs' metrics
        const baselinePreviousMetrics = {};
        ['cpu', 'memory', 'frameRate', 'batteryTemp', 'networkRx', 'networkTx'].forEach(metric => {
            const validMetrics = previousMetrics
                .map(pm => pm[metric])
                .filter(m => m !== null && m !== undefined);

            if (validMetrics.length > 0) {
                // Use 99th percentile as baseline for comparison
                baselinePreviousMetrics[metric] = {
                    min: validMetrics.reduce((sum, curr) => sum + curr.percentile99, 0) / validMetrics.length,
                    max: validMetrics.reduce((sum, curr) => sum + curr.percentile99, 0) / validMetrics.length,
                    avg: validMetrics.reduce((sum, curr) => sum + curr.percentile99, 0) / validMetrics.length,
                    percentile99: validMetrics.reduce((sum, curr) => sum + curr.percentile99, 0) / validMetrics.length
                };
            } else {
                // Provide default values when no previous metrics exist
                baselinePreviousMetrics[metric] = {
                    min: 0,
                    max: 0,
                    avg: 0,
                    percentile99: 0
                };
            }
        });

        // Prepare performance metrics with comparisons
        const performanceMetrics = {
            runId,
            deviceId,
            metrics: {},
            comparisonInfo: {
                numRunsCompared: validPreviousRuns.length,
                comparedRunIds: validPreviousRuns.map(run => run[0].runId)
            }
        };

        // Add metrics with comparisons - ensure all metrics are present
        ['cpu', 'memory', 'frameRate', 'batteryTemp', 'networkRx', 'networkTx'].forEach(metric => {
            const isHigherBetter = metric === 'frameRate';
            const currentMetric = metrics[metric];
            
            performanceMetrics.metrics[metric] = {
                min: currentMetric.min,
                max: currentMetric.max,
                avg: currentMetric.avg,
                percentile99: currentMetric.percentile99,
                comparison: {
                    min: calculateComparison(currentMetric.min, baselinePreviousMetrics[metric]?.min, isHigherBetter),
                    max: calculateComparison(currentMetric.max, baselinePreviousMetrics[metric]?.max, isHigherBetter),
                    avg: calculateComparison(currentMetric.avg, baselinePreviousMetrics[metric]?.avg, isHigherBetter),
                    percentile99: calculateComparison(currentMetric.percentile99, baselinePreviousMetrics[metric]?.percentile99, isHigherBetter)
                }
            };
        });

        // Save or update performance metrics
        const existingMetrics = await PerformanceMetrics.findOne({ runId });
        if (existingMetrics) {
            await PerformanceMetrics.findOneAndUpdate({ runId }, performanceMetrics);
        } else {
            await new PerformanceMetrics(performanceMetrics).save();
        }

        res.json({ success: true, data: performanceMetrics });
    } catch (error) {
        console.error('Error calculating performance metrics:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

// Get performance metrics for a run
const getPerformanceMetrics = async (req, res) => {
    try {
        const { runId } = req.params;
        if (!runId) {
            return res.status(400).json({ success: false, error: 'Run ID is required' });
        }

        const metrics = await PerformanceMetrics.findOne({ runId });
        if (!metrics) {
            return res.status(404).json({ success: false, error: 'Performance metrics not found' });
        }

        res.json({ success: true, data: metrics });
    } catch (error) {
        console.error('Error getting performance metrics:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

// Debug function to check run data
const debugRunData = async (req, res) => {
    try {
        const { runId } = req.params;
        
        console.log(`Debugging run data for: ${runId}`);
        
        // Check if any runs exist
        const allRuns = await Run.find({}).limit(5);
        console.log(`Total runs in database: ${await Run.countDocuments()}`);
        console.log('Sample run IDs:', allRuns.map(r => r.runId));
        
        // Try to find the specific run
        const runData = await Run.find({ runId }).sort({ timestamp: 1 });
        console.log(`Found ${runData.length} data points for runId: ${runId}`);
        
        if (runData.length > 0) {
            console.log('First data point:', JSON.stringify(runData[0], null, 2));
            console.log('Sample CPU values:', runData.slice(0, 5).map(d => d.cpu));
            console.log('Sample Memory values:', runData.slice(0, 5).map(d => d.memory));
            console.log('Sample Frame Rate values:', runData.slice(0, 5).map(d => d.frameRate));
        }
        
        res.json({ 
            success: true, 
            data: {
                totalRuns: await Run.countDocuments(),
                foundDataPoints: runData.length,
                sampleRunIds: allRuns.map(r => r.runId),
                sampleData: runData.slice(0, 3)
            }
        });
    } catch (error) {
        console.error('Error debugging run data:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

module.exports = {
    calculatePerformanceMetrics,
    getPerformanceMetrics,
    debugRunData
}; 