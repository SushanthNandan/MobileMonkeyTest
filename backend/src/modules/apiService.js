const axios = require('axios');
const runIdStore = require('./runIdStore');
const { loadAppConfig } = require('./appConfigLoader');
const { API_URL } = loadAppConfig();

// Default API URL as fallback
const DEFAULT_API_URL = 'http://localhost:5002';

// Get a valid API URL, with fallback to default
const getApiUrl = () => API_URL || DEFAULT_API_URL;

/**
 * API service for communicating with the backend
 */
class ApiService {
    /**
     * Send metrics data to the backend
     * @param {string} runId - The run ID
     * @param {object} metrics - Metrics data to send
     * @returns {Promise} - Axios response
     */
    static async sendMetrics(runId, metrics) {
        try {
            if (!runId) {
                console.error('WARNING: No runId provided to sendMetrics. Metrics will not be tracked correctly.');
                return null;
            }
            
            const apiUrl = getApiUrl();
            console.log(`Sending metrics for runId: ${runId} to ${apiUrl}`);
            return await axios.post(`${apiUrl}/api/runs`, {
                runId,
                ...metrics,
                timestamp: new Date()
            });
        } catch (err) {
            console.error(`Failed to send data to backend for runId ${runId}:`, err.message);
            throw err;
        }
    }

    /**
     * Stop the monkey test
     * @returns {Promise} - Axios response
     */
    static async stopMonkey() {
        try {
            const apiUrl = getApiUrl();
            console.log(`Stopping monkey via ${apiUrl}`);
            return await axios.post(`${apiUrl}/api/monkey/stop`);
        } catch (err) {
            console.error('Failed to stop monkey:', err.message);
            throw err;
        }
    }

    /**
     * Update test status
     * @param {string} status - The status to update
     * @param {object} data - Additional data to include
     * @returns {Promise} - Axios response
     */
    static async updateTestStatus(status, data = {}) {
        try {
            // Ensure we have a runId, either from data or from the store
            const runId = data.runId || runIdStore.getCurrentRunId();
            
            if (!runId) {
                console.error('WARNING: No runId available for status update. Status will not be tracked correctly.');
                return null;
            }
            
            const apiUrl = getApiUrl();
            console.log(`Updating test status to ${status} for runId: ${runId} via ${apiUrl}`);
            return await axios.post(`${apiUrl}/api/test-status`, {
                runId,
                status,
                timestamp: new Date(),
                ...data
            });
        } catch (err) {
            console.error(`Failed to update test status to ${status}:`, err.message);
            throw err;
        }
    }
}

module.exports = ApiService; 