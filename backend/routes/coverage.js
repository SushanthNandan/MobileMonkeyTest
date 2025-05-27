const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { exec, spawn } = require('child_process');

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

        // Execute the shell script using spawn for better handling of large outputs
        const child = spawn('bash', [scriptPath, runId, rnBuild], {
            cwd: path.join(__dirname, '../..'),
            stdio: ['pipe', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';

        // Collect stdout data
        child.stdout.on('data', (data) => {
            stdout += data.toString();
        });

        // Collect stderr data
        child.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        // Set timeout
        const timeout = setTimeout(() => {
            child.kill('SIGTERM');
            return res.status(500).json({ 
                success: false, 
                error: 'Code coverage analysis timed out after 5 minutes'
            });
        }, 300000); // 5 minutes timeout

        // Handle process completion
        child.on('close', (code) => {
            clearTimeout(timeout);
            
            if (code !== 0) {
                console.error(`Code coverage analysis failed with exit code: ${code}`);
                console.error(`stderr: ${stderr}`);
                return res.status(500).json({ 
                    success: false, 
                    error: `Code coverage analysis failed with exit code: ${code}`,
                    details: stderr
                });
            }

            console.log(`Code coverage analysis completed for ${runId}`);
            // Don't log the full stdout as it might be very large
            console.log(`stdout length: ${stdout.length} characters`);
            
            res.json({ 
                success: true, 
                message: 'Code coverage analysis completed successfully',
                outputLength: stdout.length,
                // Only include first 1000 characters of output to avoid response size issues
                outputPreview: stdout.substring(0, 1000) + (stdout.length > 1000 ? '...' : '')
            });
        });

        // Handle process errors
        child.on('error', (error) => {
            clearTimeout(timeout);
            console.error(`Code coverage analysis process error: ${error}`);
            return res.status(500).json({ 
                success: false, 
                error: `Code coverage analysis process error: ${error.message}`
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

// Endpoint to serve code coverage HTML reports directly from rktracercode directory
router.get('/report/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        // Serve directly from rktracercode_${runId}/rktracer/report/index.html
        const reportPath = path.join(__dirname, `../../rktracercode_${runId}/rktracer/report/index.html`);
        
        // Check if report exists
        if (!fs.existsSync(reportPath)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Code coverage report not found for this run. Make sure the analysis has completed successfully.' 
            });
        }

        res.sendFile(reportPath);

    } catch (error) {
        console.error('Error serving coverage report:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Endpoint to check if coverage report exists for a run
router.get('/reports/:runId', (req, res) => {
    try {
        const { runId } = req.params;
        const reportPath = path.join(__dirname, `../../rktracercode_${runId}/rktracer/report/index.html`);
        const reportDir = path.join(__dirname, `../../rktracercode_${runId}/rktracer/report/`);
        
        // Check if report directory and index.html exist
        if (!fs.existsSync(reportPath)) {
            return res.json({ 
                success: true, 
                reports: [],
                message: 'No coverage reports found for this run'
            });
        }

        // Get report info
        const stats = fs.statSync(reportPath);
        const reports = [{
            name: 'index.html',
            path: `/api/coverage/report/${runId}`,
            size: stats.size,
            created: stats.mtime
        }];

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

// Endpoint to serve supporting files (CSS, JS, etc.) for coverage reports
router.get('/report/:runId/*', (req, res) => {
    try {
        const { runId } = req.params;
        const filePath = req.params[0]; // Get the wildcard part
        
        // Security check - ensure filename doesn't contain path traversal
        if (filePath.includes('..')) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid file path' 
            });
        }

        // Construct full path to the file in the report directory
        const fullPath = path.join(__dirname, `../../rktracercode_${runId}/rktracer/report/`, filePath);
        
        // Check if file exists
        if (!fs.existsSync(fullPath)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Coverage report file not found' 
            });
        }

        // Set appropriate content type based on file extension
        const ext = path.extname(filePath).toLowerCase();
        const contentTypes = {
            '.css': 'text/css',
            '.js': 'application/javascript',
            '.html': 'text/html',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.svg': 'image/svg+xml'
        };

        if (contentTypes[ext]) {
            res.setHeader('Content-Type', contentTypes[ext]);
        }

        res.sendFile(fullPath);

    } catch (error) {
        console.error('Error serving coverage report file:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router; 