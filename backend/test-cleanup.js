/**
 * Test script for MongoDB cleanup job
 * Run with: node test-cleanup.js [daysToKeep]
 */

const mongoose = require('mongoose');
const { cleanupOldData } = require('./cron/cleanupJob');

// Get days from command line or use default
const daysToKeep = process.argv[2] ? parseInt(process.argv[2], 10) : 1;

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://test-cleanup.js.wrong.url:27017/smart-monkey')
  .then(async () => {
    console.log('MongoDB connected for cleanup test');
    console.log(`Testing cleanup for data older than ${daysToKeep} days`);
    
    try {
      await cleanupOldData(daysToKeep);
      console.log('Cleanup test completed successfully');
    } catch (error) {
      console.error('Cleanup test failed:', error);
    } finally {
      // Close MongoDB connection when done
      await mongoose.connection.close();
      console.log('MongoDB connection closed');
      process.exit(0);
    }
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  }); 