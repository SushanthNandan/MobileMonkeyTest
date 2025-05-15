const axios = require('axios');
const { API_URL } = require('./config');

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
            return await axios.post(`${API_URL}/api/runs`, {
                runId,
                ...metrics,
                timestamp: new Date()
            });
        } catch (err) {
            console.error('Failed to send data to backend:', err.message);
            throw err;
        }
    }

    /**
     * Stop the monkey test
     * @returns {Promise} - Axios response
     */
    static async stopMonkey() {
        try {
            return await axios.post(`${API_URL}/api/monkey/stop`);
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
            return await axios.post(`${API_URL}/api/test-status`, {
                status,
                ...data
            });
        } catch (err) {
            console.error(`Failed to update test status to ${status}:`, err.message);
            throw err;
        }
    }
}

module.exports = ApiService; 