const cron = require('node-cron');
const Run = require('../models/run');
const Screenshot = require('../models/Screenshot');
const fs = require('fs');
const path = require('path');

/**
 * Delete old MongoDB records and related files
 * @param {Number} daysToKeep - Number of days to keep records for
 */
const cleanupOldData = async (daysToKeep = 30) => {
    try {
        console.log(`Starting MongoDB cleanup - removing data older than ${daysToKeep} days`);
        
        // Calculate cutoff date
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
        
        // Find and delete old run records
        const oldRuns = await Run.find({ timestamp: { $lt: cutoffDate } });
        
        console.log(`Found ${oldRuns.length} old runs to clean up`);
        
        // Delete associated screenshot files before deleting DB records
        for (const run of oldRuns) {
            try {
                // Extract runId for directory cleanup
                if (run.runId) {
                    const runFolder = path.resolve(process.cwd(), '..', 'frontend', 'public', 'images', run.runId);
                    console.log(`Deleting screenshot directory for run ${runFolder}`);
                    if (fs.existsSync(runFolder)) {
                        fs.rmSync(runFolder, { recursive: true, force: true });
                        console.log(`Deleted screenshot directory for run ${run.runId}`);
                    }
                    
                    // Delete log files
                    const logFolder = path.resolve(process.cwd(), '..', 'logs', run.runId);
                    if (fs.existsSync(logFolder)) {
                        fs.rmSync(logFolder, { recursive: true, force: true });
                        console.log(`Deleted log directory for run ${run.runId}`);
                    }
                }
            } catch (err) {
                console.error(`Error cleaning up files for run ${run.runId}:`, err);
            }
        }
        
        // Delete old run data from database
        const deleteRunsResult = await Run.deleteMany({ timestamp: { $lt: cutoffDate } });
        
        // Delete old screenshot data
        const deleteScreenshotsResult = await Screenshot.deleteMany({ timestamp: { $lt: cutoffDate } });
        
        console.log(`Cleanup complete: Deleted ${deleteRunsResult.deletedCount} runs and ${deleteScreenshotsResult.deletedCount} screenshots`);
    } catch (error) {
        console.error('Error in cleanup job:', error);
    }
};

// Schedule cleanup to run at 2:00 AM every day
const scheduleCleanupJob = (testMode = false) => {
    if (testMode) {
        // In test mode, run after 10 seconds
        console.log('TEST MODE: Cleanup job will run in 10 seconds...');
        setTimeout(async () => {
            console.log('Running test cleanup job now');
            await cleanupOldData(1); // Use 1 day for testing
        }, 10000);
        return;
    }
    
    // Run at 2:00 AM every day (0 2 * * *)
    cron.schedule('0 2 * * *', async () => {
        console.log('Running MongoDB cleanup cron job');
        await cleanupOldData();
    });
    
    console.log('MongoDB cleanup cron job scheduled to run daily at 2:00 AM');
};

module.exports = {
    cleanupOldData,
    scheduleCleanupJob
}; 