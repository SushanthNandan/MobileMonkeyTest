const { scheduleCleanupJob } = require('./cron/cleanupJob');

// Add this code near the end of the file, before the server starts listening
// Initialize the cron job for MongoDB cleanup
scheduleCleanupJob(); 