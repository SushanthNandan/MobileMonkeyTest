import React from 'react';
import './CoverageReportError.css';

const CoverageReportError = ({ 
    isOpen, 
    onClose,
    runId
}) => {
    if (!isOpen) return null;

    return (
        <div className="coverage-error-overlay">
            <div className="coverage-error-dialog">
                <div className="coverage-error-content">
                    <div className="coverage-error-header">
                        <div className="header-content">
                            <div className="report-type">
                                <i className="bi bi-file-earmark-bar-graph"></i>
                                <span>Coverage Report</span>
                            </div>
                            <div className="error-status">Report Not Available</div>
                        </div>
                        <button className="close-button" onClick={onClose}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>
                    
                    <div className="coverage-error-body">
                        <div className="error-illustration">
                            <i className="bi bi-file-earmark-x"></i>
                        </div>
                        
                        <div className="error-details">
                            <h3>Coverage Report Not Found</h3>
                            <div className="run-id-badge">
                                <i className="bi bi-hash"></i>
                                <span>{runId}</span>
                            </div>
                            <p className="error-message">
                                The code coverage report for this test run is not available. This could be because:
                            </p>
                        </div>

                        <div className="possible-reasons">
                            <div className="reasons-list">
                                <div className="reason-item">
                                    <i className="bi bi-dot"></i>
                                    <span>The test run is still in progress</span>
                                </div>
                                <div className="reason-item">
                                    <i className="bi bi-dot"></i>
                                    <span>Code coverage was not enabled for this run</span>
                                </div>
                                <div className="reason-item">
                                    <i className="bi bi-dot"></i>
                                    <span>The test run encountered an error</span>
                                </div>
                            </div>
                        </div>

                        <div className="suggestion-box">
                            <i className="bi bi-lightbulb"></i>
                            <p>Try checking the test status and logs for more information about this run.</p>
                        </div>

                        <div className="action-buttons">
                            <button 
                                className="view-logs-button"
                                onClick={onClose}
                            >
                                <i className="bi bi-journal-text"></i>
                                View Test Logs
                            </button>
                            <button 
                                className="dismiss-button"
                                onClick={onClose}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CoverageReportError; 