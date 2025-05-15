const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

// Get path to test metadata file
const TEST_METADATA_PATH = path.join(__dirname, '../../tests/wdio/test-metadata.json');

/**
 * Load test metadata from file
 * @returns {Array} Array of test objects
 */
function loadTestMetadata() {
    try {
        // Check if file exists
        if (!fs.existsSync(TEST_METADATA_PATH)) {
            return { tests: [] };
        }
        
        // Read and parse file
        const data = fs.readFileSync(TEST_METADATA_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error loading test metadata:', error);
        return { tests: [] };
    }
}

// Endpoint to list all available tests
router.get('/list', (req, res) => {
    try {
        const testData = loadTestMetadata();
        
        // Validate that test files exist
        const validTests = testData.tests.filter(test => {
            const testPath = path.join(__dirname, '../../', test.path);
            return fs.existsSync(testPath);
        });
        
        res.json({ 
            success: true, 
            tests: validTests.map(test => ({
                id: test.id,
                name: test.name,
                description: test.description,
                type: test.type
            }))
        });
    } catch (error) {
        console.error('Error listing test files:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint to get details for a specific test
router.get('/:testId', (req, res) => {
    try {
        const { testId } = req.params;
        const testData = loadTestMetadata();
        
        // Find the requested test
        const test = testData.tests.find(t => t.id === testId);
        
        if (!test) {
            return res.status(404).json({ 
                success: false, 
                error: `Test with ID ${testId} not found` 
            });
        }
        
        // Check if test file exists
        const testPath = path.join(__dirname, '../../', test.path);
        if (!fs.existsSync(testPath)) {
            return res.status(404).json({ 
                success: false, 
                error: `Test file not found at ${test.path}` 
            });
        }
        
        res.json({ success: true, test });
    } catch (error) {
        console.error('Error getting test details:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router; 