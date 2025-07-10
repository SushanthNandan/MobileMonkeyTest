import React, { useState } from 'react';
import config from '../config';

// Helper function to format log file display in the UI
const formatLogFileDisplay = (file) => {
    if (file.isRecording) {
        return 'Screen Recording';
    }
    return file.name;
};

// Helper function to format timestamp to IST
const formatTimestampToIST = (timestamp) => {
    const options = { 
        timeZone: 'Asia/Kolkata',
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    };
    
    return new Date(timestamp).toLocaleString('en-IN', options);
};

// Helper function to handle direct downloads
const handleDownload = async (path, isRecording) => {
    if (isRecording) {
        const [runId, filename] = path.split('/');
        const url = `${config.apiUrl}/api/recordings/download/${encodeURIComponent(runId)}/${encodeURIComponent(filename)}`;
        
        // Create a temporary link element for direct download
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', ''); // This triggers download instead of navigation
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } else {
        const url = `${config.apiUrl}/api/logs/download/${path}`;
        window.open(url, '_blank');
    }
};

// Function to view video in new tab with streaming
const handleViewVideo = (path) => {
    const [runId, filename] = path.split('/');
    const viewUrl = `${config.apiUrl}/api/recordings/view?runId=${encodeURIComponent(runId)}&filename=${encodeURIComponent(filename)}`;
    window.open(viewUrl, '_blank');
};

const LogsAndRecordings = ({ logFiles, onClose }) => {
    const [selectedLogContent, setSelectedLogContent] = useState('');
    const [showLogContent, setShowLogContent] = useState(false);
    const [loadingLogContent, setLoadingLogContent] = useState(false);
    const [selectedLogName, setSelectedLogName] = useState('');

    // Function to view log file content
    const viewLogFile = async (logPath, logName) => {
        setLoadingLogContent(true);
        setSelectedLogName(logName);
        try {
            const response = await fetch(`${config.apiUrl}/api/logs/view/${logPath}`);
            const data = await response.json();
            if (data.success) {
                setSelectedLogContent(data.content);
                setShowLogContent(true);
            } else {
                alert('Failed to load log content: ' + (data.error || 'Unknown error'));
                setSelectedLogContent('Error loading log content');
            }
        } catch (error) {
            console.error('Error viewing log file:', error);
            setSelectedLogContent(`Error loading log: ${error.message}`);
        } finally {
            setLoadingLogContent(false);
        }
    };

    return (
        <>
            {showLogContent && (
                <div className="modal fade show" style={{ display: 'block' }}>
                    <div className="modal-dialog modal-lg">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Log Content: {selectedLogName}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowLogContent(false)}></button>
                            </div>
                            <div className="modal-body">
                                {loadingLogContent ? (
                                    <div className="text-center p-5">
                                        <div className="spinner-border" role="status">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                        <p className="mt-2">Loading log content...</p>
                                    </div>
                                ) : (
                                    <pre className="p-3 bg-light" style={{ maxHeight: '70vh', overflow: 'auto' }}>
                                        {selectedLogContent}
                                    </pre>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show"></div>
                </div>
            )}

            <div className="d-flex justify-content-end mb-3">
                <button className="btn btn-success btn-sm">
                    <i className="bi bi-file-earmark-zip me-1"></i> Download All as ZIP
                </button>
            </div>
            
            <div className="table-responsive">
                <table className="table table-hover">
                    <thead className="table-light">
                        <tr>
                            <th>File Type</th>
                            <th>Timestamp</th>
                            <th>Size</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {logFiles.map((file, index) => (
                            <tr key={index}>
                                <td>
                                    {file.isRecording ? (
                                        <i className="bi bi-film text-danger me-2"></i>
                                    ) : (
                                        <i className="bi bi-file-text text-primary me-2"></i>
                                    )}
                                    {formatLogFileDisplay(file)}
                                </td>
                                <td>
                                    <small className="text-muted">
                                        {file.isRecording ? 'Video' : formatTimestampToIST(file.timestamp)}
                                    </small>
                                </td>
                                <td>
                                    <small className="text-muted">
                                        {file.isRecording ? 'Video' : `${Math.round(file.size / 1024)} KB`}
                                    </small>
                                </td>
                                <td>
                                    <div className="btn-group btn-group-sm">
                                        <button 
                                            className="btn btn-primary"
                                            onClick={() => handleDownload(file.path, file.isRecording)}
                                            title="Download file"
                                            disabled={file.isRecording && !file.available}
                                        >
                                            <i className="bi bi-download"></i>
                                        </button>
                                        {file.isRecording ? (
                                            <button 
                                                className="btn btn-info"
                                                onClick={() => handleViewVideo(file.path)}
                                                title={file.available ? "View recording" : "Recording not available"}
                                                disabled={!file.available}
                                            >
                                                <i className="bi bi-play-circle"></i>
                                            </button>
                                        ) : (
                                            <button 
                                                className="btn btn-info"
                                                onClick={() => viewLogFile(file.path, formatLogFileDisplay(file))}
                                                title="View log content"
                                            >
                                                <i className="bi bi-eye"></i>
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="text-muted small">All timestamps displayed in Indian Standard Time (UTC+5:30)</p>
            
            <div className="text-end mt-3">
                <button className="btn btn-secondary" onClick={onClose}>
                    Close
                </button>
            </div>
        </>
    );
};

export default LogsAndRecordings; 