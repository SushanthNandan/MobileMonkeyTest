import React from 'react';
import './InstallationErrorDialog.css';

const InstallationErrorDialog = ({ 
    isOpen, 
    onClose, 
    appName,
    deviceName
}) => {
    if (!isOpen) return null;

    return (
        <div className="installation-error-overlay">
            <div className="installation-error-dialog">
                <div className="installation-error-content">
                    <div className="installation-error-header">
                        <div className="header-content">
                            <div className="device-info">
                                <i className="bi bi-phone"></i>
                                <span>{deviceName}</span>
                            </div>
                            <div className="error-status">Installation Required</div>
                        </div>
                        <button className="close-button" onClick={onClose}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>
                    
                    <div className="installation-error-body">
                        <div className="error-illustration">
                            <i className="bi bi-exclamation-diamond-fill"></i>
                        </div>
                        
                        <div className="error-details">
                            <h3>App Not Found</h3>
                            <div className="app-badge">
                                <i className="bi bi-android2"></i>
                                <span>{appName}</span>
                            </div>
                            <p className="error-message">
                                This app needs to be installed on the device before running the test.
                            </p>
                        </div>

                        <div className="installation-steps">
                            <div className="steps-header">
                                <i className="bi bi-list-check"></i>
                                <span>Installation Steps:</span>
                            </div>
                            <ol>
                                <li>Open Device Control Panel</li>
                                <li>Navigate to App Installation section</li>
                                <li>Select and install the correct APK</li>
                                <li>Wait for installation to complete</li>
                            </ol>
                        </div>

                        <div className="action-buttons">
                            <button 
                                className="control-panel-button"
                                onClick={() => window.open('http://192.168.100.38:7100/#!/control/85ae52df', '_blank')}
                            >
                                <i className="bi bi-tools"></i>
                                Open Device Control
                            </button>
                            <button 
                                className="dismiss-button"
                                onClick={onClose}
                            >
                                Dismiss
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InstallationErrorDialog; 