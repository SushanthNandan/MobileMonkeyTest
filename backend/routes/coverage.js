const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');

// Endpoint to trigger code coverage analysis
router.post('/analyze/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        const { rnBuild } = req.body;

        if (!rnBuild) {
            return res.status(400).json({ 
                success: false, 
                error: 'RN Build is required for code coverage analysis' 
            });
        }

        console.log(`Starting code coverage analysis for runId: ${runId}, rnBuild: ${rnBuild}`);

        // Path to the shell script
        const scriptPath = path.join(__dirname, '../../process_code_coverage.sh');
        
        // Check if script exists
        if (!fs.existsSync(scriptPath)) {
            return res.status(500).json({ 
                success: false, 
                error: 'Code coverage script not found' 
            });
        }

        // Execute the shell script
        const command = `bash "${scriptPath}" "${runId}" "${rnBuild}"`;
        
        exec(command, { 
            cwd: path.join(__dirname, '../..'),
            timeout: 300000 // 5 minutes timeout
        }, (error, stdout, stderr) => {
            if (error) {
                console.error(`Code coverage analysis failed: ${error}`);
                console.error(`stderr: ${stderr}`);
                return res.status(500).json({ 
                    success: false, 
                    error: `Code coverage analysis failed: ${error.message}`,
                    details: stderr
                });
            }

            console.log(`Code coverage analysis completed for ${runId}`);
            console.log(`stdout: ${stdout}`);
            
            res.json({ 
                success: true, 
                message: 'Code coverage analysis completed successfully',
                output: stdout
            });
        });

    } catch (error) {
        console.error('Error in code coverage analysis:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Endpoint to serve code coverage HTML reports
router.get('/report/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        const reportsDir = path.join(__dirname, '../../reports', runId);
        
        // Check if reports directory exists
        if (!fs.existsSync(reportsDir)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Code coverage report not found for this run' 
            });
        }

        // Look for HTML files in the reports directory
        const files = fs.readdirSync(reportsDir);
        const htmlFiles = files.filter(file => file.endsWith('.html'));
        
        if (htmlFiles.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'No HTML reports found for this run' 
            });
        }

        // Serve the first HTML file found (or you can implement logic to serve a specific one)
        const htmlFile = htmlFiles[0];
        const filePath = path.join(reportsDir, htmlFile);
        
        res.sendFile(filePath);

    } catch (error) {
        console.error('Error serving coverage report:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Endpoint to list available coverage reports for a run
router.get('/reports/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        const reportsDir = path.join(__dirname, '../../reports', runId);
        
        // Check if reports directory exists
        if (!fs.existsSync(reportsDir)) {
            return res.json({ 
                success: true, 
                reports: [],
                message: 'No coverage reports found for this run'
            });
        }

        // Get list of HTML files
        const files = fs.readdirSync(reportsDir);
        const htmlFiles = files.filter(file => file.endsWith('.html'));
        
        const reports = htmlFiles.map(file => ({
            name: file,
            path: `/api/coverage/report/${runId}/${file}`,
            size: fs.statSync(path.join(reportsDir, file)).size,
            created: fs.statSync(path.join(reportsDir, file)).mtime
        }));

        res.json({ 
            success: true, 
            reports: reports
        });

    } catch (error) {
        console.error('Error listing coverage reports:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Endpoint to serve specific coverage report files
router.get('/report/:runId/:filename', (req, res) => {
    try {
        const { runId, filename } = req.params;
        const filePath = path.join(__dirname, '../../reports', runId, filename);
        
        // Security check - ensure filename doesn't contain path traversal
        if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid filename' 
            });
        }

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Coverage report file not found' 
            });
        }

        res.sendFile(filePath);

    } catch (error) {
        console.error('Error serving coverage report file:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router; 