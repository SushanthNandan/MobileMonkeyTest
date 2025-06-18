const { runId, getRunId, getScreenshotPath } = require('./backend/src/modules/config');

console.log('Initial runId:', runId);

// Set a custom runId
const customRunId = 'frontend_generated_test_id_123';
const updatedRunId = getRunId(customRunId);
console.log('Updated runId:', updatedRunId);

// Get the screenshot path for the new runId
const ssPath = getScreenshotPath();
console.log('Screenshot path:', ssPath);

// Verify the runId is stored
console.log('Current runId:', getRunId()); 