const { loadAppConfig } = require('./appConfigLoader');
const path = require('path');
const fs = require('fs');
const now = new Date();
const timestamp = now.toISOString().replace(/[:.]/g, '-'); // ISO format for unique ID
const humanReadableTimestamp = now.toLocaleString('en-US', { // Human-readable format
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false // Use 24-hour format
}).replace(/[/, ]/g, '-').replace(/:/g, '-'); // Replace separators for file-safe format

// Fix for midnight showing as 24:XX instead of 00:XX
const correctedTimestamp = humanReadableTimestamp.replace(/^(\d{2}-\d{2}-\d{4}-)24-/, '$100-');

const {  appConfig, deviceId,apk } = loadAppConfig();

// Define the global path for images
const runId = `monkey_run_${correctedTimestamp}_${deviceId}_${appConfig.packageName}_${apk}`; // Use human-readable timestamp for run ID

// API URL for backend communication
const API_URL = process.env.API_URL || 'http://localhost:5001';

const SS_PATH = path.resolve(process.cwd(), `../frontend/public/images/${runId}`);

// Ensure the screenshots directory exists
if (!fs.existsSync(SS_PATH)) {
    fs.mkdirSync(SS_PATH, { recursive: true });
}

module.exports = {
    SS_PATH,
    runId,
    API_URL
};