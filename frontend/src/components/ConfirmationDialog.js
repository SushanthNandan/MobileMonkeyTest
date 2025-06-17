import React from 'react';
import './ConfirmationDialog.css';

const ConfirmationDialog = ({ 
    isOpen, 
    onClose, 
    onConfirm, 
    packageName, 
    version 
}) => {
    if (!isOpen) return null;

    return (
        <div className="confirmation-dialog-overlay">
            <div className="confirmation-dialog">
                <div className="confirmation-dialog-content">
                    <div className="confirmation-dialog-header">
                        <h2>Confirm App Installation</h2>
                        <button className="close-button" onClick={onClose}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>
                    
                    <div className="confirmation-dialog-body">
                        <div className="package-info">
                            <div className="info-row">
                                <span className="info-label">Package Name:</span>
                                <code className="package-name">{packageName}</code>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Version:</span>
                                <code className="version-number">{version}</code>
                            </div>
                        </div>
                        
                        <div className="warning-message">
                            <i className="bi bi-exclamation-triangle-fill warning-icon"></i>
                            <p>Make sure the app is already installed on the device before proceeding.</p>
                        </div>
                    </div>

                    <div className="confirmation-dialog-footer">
                        <button 
                            className="btn-secondary" 
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button 
                            className="btn-primary" 
                            onClick={onConfirm}
                        >
                            Confirm
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConfirmationDialog; 