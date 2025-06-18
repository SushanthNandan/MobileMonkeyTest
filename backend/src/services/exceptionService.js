const ExceptionData = require('../models/ExceptionData');
const fs = require('fs').promises;
const path = require('path');

class ExceptionService {
    constructor() {
    }

    /**
     * Process a log line to determine if it contains an exception
     * @param {string} line - The log line to process
     * @returns {Object|null} - Exception info if found, null otherwise
     */
    processLogLine(line) {
        if (!line) return null;

        // Check for specific exception types only
        let type = null;
        if (line.match(/FATAL EXCEPTION/i)) {  // Case-insensitive match for FATAL EXCEPTION
            type = 'Fatal';
        } else if (line.match(/jsExceptionHandler/)) {  // Exact match for jsExceptionHandler
            type = 'jsExceptionHandler';
        } else if (line.match(/Exception:.*(?:RuntimeException|NullPointerException|IllegalStateException)/)) {
            // Only catch specific important exceptions
            type = 'Exception';
        }

        // If no specific exception type matched, return null
        if (!type) {
            return null;
        }

        // Find package name if presen
        return {
            log: line.trim(),
            type,
            packageName: null,
            timestamp: new Date()
        };
    }

    /**
     * Process device logs to find and store exceptions
     * @param {string} runId - The run ID
     * @param {string} appVersion - The app version
     * @param {string} logsPath - Path to the device logs
     */
    async processDeviceLogs(runId, appVersion, logsPath) {
        try {
            console.log(`[ExceptionService] Processing device logs for run ${runId} ${appVersion} at ${logsPath} at ${new Date().toISOString()} `);
            // Read all log files in the directory
            const files = await fs.readdir(logsPath);
            const logFiles = files.filter(file => file.endsWith('.txt'));

            let exceptions = [];

            // Process each log file
            for (const file of logFiles) {
                const filePath = path.join(logsPath, file);
                const content = await fs.readFile(filePath, 'utf8');
                const lines = content.split('\n');

                for (const line of lines) {
                    const exceptionInfo = this.processLogLine(line);
                    if (exceptionInfo) {
                        exceptions.push(exceptionInfo);
                    }
                }
                
            }

            if (exceptions.length > 0) {
                // Check for existing exceptions to mark duplicates
                const existingExceptions = await ExceptionData.findOne({ runId });
                
                if (existingExceptions) {
                    // Mark duplicates as not new
                    exceptions = exceptions.map(exception => {
                        const isDuplicate = existingExceptions.exceptions.some(
                            existing => existing.log === exception.log
                        );
                        return { ...exception, isNew: !isDuplicate };
                    });

                    // Add new exceptions to existing record
                    await ExceptionData.updateOne(
                        { runId },
                        { $push: { exceptions: { $each: exceptions } } }
                    );
                } else {
                    // Create new record
                    await ExceptionData.create({
                        runId,
                        appVersion,
                        exceptions
                    });
                }

                console.log(`[ExceptionService] Processed ${exceptions.length} exceptions for run ${runId}`);
            }
        } catch (error) {
            console.error('[ExceptionService] Error processing device logs:', error);
            throw error;
        }
    }
}

module.exports = new ExceptionService(); 