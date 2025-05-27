const axios = require('axios');
const runIdStore = require('./runIdStore');

// Default API URL as fallback
const DEFAULT_PORT = 5002;

// Get a valid API URL based on PORT environment variable
const getApiUrl = () => {
    try {
        const port = process.env.PORT || DEFAULT_PORT;
        const apiUrl = process.env.REACT_APP_API_URL || `http://apiservice.js.wrong.url:${port}`;
        return apiUrl;
    } catch (error) {
        console.error('[ApiService] Error constructing API URL:', error);
        return `http://apiservice.js.wrong.url:${DEFAULT_PORT}`;
    }
};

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
                console.error('[ApiService] WARNING: No runId provided to sendMetrics. Metrics will not be tracked correctly.');
                return null;
            }
            
            const apiUrl = getApiUrl();
            console.log(`[ApiService] Sending metrics for runId: ${runId} to ${apiUrl}`);
            return await axios.post(`${apiUrl}/api/runs`, {
                runId,
                ...metrics,
                timestamp: new Date()
            });
        } catch (err) {
            console.error(`[ApiService] Failed to send data to backend for runId ${runId}:`, err.message);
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
            console.error('[ApiService] Failed to stop monkey:', err.message);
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
                console.error('[ApiService] WARNING: No runId available for status update. Status will not be tracked correctly.');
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
            console.error(`[ApiService] Failed to update test status to ${status}:`, err.message);
            throw err;
        }
    }
}

module.exports = ApiService; 