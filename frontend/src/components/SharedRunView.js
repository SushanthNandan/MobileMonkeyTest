import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import config from '../config';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    PieController,
    ArcElement,
    TimeScale,
    TimeSeriesScale
} from 'chart.js';
import { Line, Pie } from 'react-chartjs-2';
import 'bootstrap/dist/css/bootstrap.min.css';
import './Dashboard.css';
import Navbar from './Navbar';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    PieController,
    ArcElement,
    TimeScale,
    TimeSeriesScale
);

function SharedRunView() {
    const [sharedData, setSharedData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [hoveredChartIndex, setHoveredChartIndex] = useState(null);
    const [hoveredScreenshotIndex, setHoveredScreenshotIndex] = useState(null);
    const [hoveredScreenshot, setHoveredScreenshot] = useState(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [showModal, setShowModal] = useState(false);
    const [selectedScreenshot, setSelectedScreenshot] = useState(null);

    // Get share token from URL using React Router
    const { shareToken } = useParams();

    useEffect(() => {
        const fetchSharedData = async () => {
            try {
                setLoading(true);
                const apiUrl = config.apiUrl || window.location.origin;
                const response = await axios.get(`${apiUrl}/api/data/shared/${shareToken}`);
                
                if (response.data.success) {
                    setSharedData(response.data.data);
                } else {
                    setError(response.data.error || 'Failed to load shared data');
                }
            } catch (error) {
                console.error('Error fetching shared data:', error);
                if (error.response?.status === 404) {
                    setError('Share link not found or has expired');
                } else if (error.response?.status === 410) {
                    setError('Share link has expired');
                } else {
                    setError('Failed to load shared data');
                }
            } finally {
                setLoading(false);
            }
        };

        if (shareToken) {
            fetchSharedData();
        }
    }, [shareToken]);

    const formatDateToIST = (date) => {
        if (!date) return 'N/A';
        const istDate = new Date(date);
        return istDate.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const getISTTimeForChart = (timestamp) => {
        const date = new Date(timestamp);
        const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
        return istDate.toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const getMainChartData = (data, label) => {
        if (!data || data.length === 0) return null;

        const timestamps = data.map(item => getISTTimeForChart(item.timestamp));
        const cpuData = data.map(item => {
            const cpu = parseFloat(item.cpu.replace('%', ''));
            return isNaN(cpu) ? 0 : cpu;
        });
        const memoryData = data.map(item => {
            const memory = parseFloat(item.memory.replace(' MB', ''));
            return isNaN(memory) ? 0 : memory;
        });
        const fpsData = data.map(item => {
            if (item.frameRate && typeof item.frameRate === 'object') {
                return item.frameRate.fps || 0;
            }
            return 0;
        });

        return {
            labels: timestamps,
            datasets: [
                {
                    label: 'CPU (%)',
                    data: cpuData,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.5)',
                    yAxisID: 'y',
                },
                {
                    label: 'Memory (MB)',
                    data: memoryData,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.5)',
                    yAxisID: 'y',
                },
                {
                    label: 'Frame Rate (FPS)',
                    data: fpsData,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.5)',
                    yAxisID: 'fps',
                }
            ]
        };
    };

    const getNetworkChartData = (data, label) => {
        if (!data || data.length === 0) return null;

        const timestamps = data.map(item => getISTTimeForChart(item.timestamp));
        const rxData = data.map(item => {
            const rx = parseFloat(item.networkRx.replace(' KB', ''));
            return isNaN(rx) ? 0 : rx;
        });
        const txData = data.map(item => {
            const tx = parseFloat(item.networkTx.replace(' KB', ''));
            return isNaN(tx) ? 0 : tx;
        });

        return {
            labels: timestamps,
            datasets: [
                {
                    label: 'Network RX (KB)',
                    data: rxData,
                    borderColor: 'rgb(255, 159, 64)',
                    backgroundColor: 'rgba(255, 159, 64, 0.5)',
                },
                {
                    label: 'Network TX (KB)',
                    data: txData,
                    borderColor: 'rgb(153, 102, 255)',
                    backgroundColor: 'rgba(153, 102, 255, 0.5)',
                }
            ]
        };
    };

    const getBatteryChartData = (data, label) => {
        if (!data || data.length === 0) return null;

        const timestamps = data.map(item => getISTTimeForChart(item.timestamp));
        const batteryLevelData = data.map(item => {
            const level = parseFloat(item.batteryLevel);
            return isNaN(level) ? 0 : level;
        });
        const batteryTempData = data.map(item => {
            const temp = parseFloat(item.batteryTemp);
            return isNaN(temp) ? 0 : temp;
        });

        return {
            labels: timestamps,
            datasets: [
                {
                    label: 'Battery Level (%)',
                    data: batteryLevelData,
                    borderColor: 'rgb(255, 205, 86)',
                    backgroundColor: 'rgba(255, 205, 86, 0.5)',
                    yAxisID: 'y',
                },
                {
                    label: 'Battery Temperature (°C)',
                    data: batteryTempData,
                    borderColor: 'rgb(201, 203, 207)',
                    backgroundColor: 'rgba(201, 203, 207, 0.5)',
                    yAxisID: 'temp',
                }
            ]
        };
    };



    const handleScreenshotHover = (index) => {
        setHoveredScreenshotIndex(index);
    };

    const handleMouseMove = (e) => {
        setMousePos({ x: e.clientX, y: e.clientY });
    };

    const formatValue = (value, metric) => {
        if (value === null || value === undefined) return 'N/A';
        
        if (metric === 'frameRate' && typeof value === 'object') {
            const fps = value.fps || 0;
            const jankyPercentage = value.detailedMetrics?.jankyPercentage || 0;
            return `${fps.toFixed(2)} FPS (${jankyPercentage.toFixed(1)}% janky)`;
        }
        
        if (typeof value === 'number') {
            return value.toFixed(2);
        }
        
        return value.toString();
    };

    const formatTimestamp = (timestamp) => {
        if (!timestamp) return 'N/A';
        return formatDateToIST(timestamp);
    };

    const getStatusBadge = (status) => {
        const statusColors = {
            'RUNNING': 'bg-warning',
            'PASSED': 'bg-success',
            'FAILED': 'bg-danger',
            'CRASHED': 'bg-danger',
            'TIMEOUT': 'bg-warning',
            'STOPPED': 'bg-secondary'
        };
        
        return (
            <span className={`badge ${statusColors[status] || 'bg-secondary'}`}>
                {status}
            </span>
        );
    };

    const downloadLogFile = (logPath, isRecording = false) => {
        const baseUrl = config.apiUrl;
        const endpoint = isRecording ? 
            `${baseUrl}/api/recordings/download/${sharedData.runId}/${logPath}` :
            `${baseUrl}/api/data/logs/${sharedData.runId}/${logPath}`;
        
        const link = document.createElement('a');
        link.href = endpoint;
        link.download = logPath;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const viewLogFile = async (logPath, logName) => {
        const baseUrl = config.apiUrl;
        const endpoint = logPath.endsWith('.mp4') ? 
            `${baseUrl}/api/recordings/view` :
            `${baseUrl}/api/data/logs/${sharedData.runId}/${logPath}`;
        
        if (logPath.endsWith('.mp4')) {
            // For videos, open in new tab
            window.open(endpoint, '_blank');
        } else {
            // For other files, open in new tab
            window.open(endpoint, '_blank');
        }
    };

    if (loading) {
        return (
            <div className="container-fluid">
                <Navbar />
                <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <span className="ms-3">Loading shared run data...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container-fluid">
                <Navbar />
                <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
                    <div className="text-center">
                        <div className="alert alert-danger" role="alert">
                            <h4 className="alert-heading">Error Loading Shared Data</h4>
                            <p>{error}</p>
                            <hr />
                            <p className="mb-0">
                                <a href="/" className="btn btn-primary">Return to Dashboard</a>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!sharedData) {
        return (
            <div className="container-fluid">
                <Navbar />
                <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
                    <div className="text-center">
                        <div className="alert alert-warning" role="alert">
                            <h4 className="alert-heading">No Data Available</h4>
                            <p>The shared run data is not available.</p>
                            <hr />
                            <p className="mb-0">
                                <a href="/" className="btn btn-primary">Return to Dashboard</a>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const mainChartData = getMainChartData(sharedData.runs, 'Performance Metrics');
    const networkChartData = getNetworkChartData(sharedData.runs, 'Network Usage');
    const batteryChartData = getBatteryChartData(sharedData.runs, 'Battery Status');

    return (
        <div className="container-fluid" onMouseMove={handleMouseMove}>
            <Navbar />
            
            <div className="row">
                <div className="col-12">
                    <div className="card mb-4">
                        <div className="card-header">
                            <h3>Shared Run: {sharedData.runId}</h3>
                            <p className="text-muted mb-0">
                                This is a shared view of run data. The data may have been deleted by the cleanup job.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Test Status */}
            {sharedData.testStatus && (
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Test Status {getStatusBadge(sharedData.testStatus.status)}</h4>
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    <div className="col-md-6">
                                        <p><strong>Started (IST):</strong> {formatDateToIST(sharedData.testStatus.startTime)}</p>
                                        {sharedData.testStatus.endTime && (
                                            <p><strong>Ended (IST):</strong> {formatDateToIST(sharedData.testStatus.endTime)}</p>
                                        )}
                                    </div>
                                    <div className="col-md-6">
                                        {sharedData.testStatus.duration && (
                                            <p><strong>Duration:</strong> {
                                                (() => {
                                                    const seconds = Math.round(sharedData.testStatus.duration / 1000);
                                                    const minutes = Math.floor(seconds / 60);
                                                    const remainingSeconds = seconds % 60;
                                                    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ${remainingSeconds} ${remainingSeconds === 1 ? 'second' : 'seconds'}`;
                                                })()
                                            }</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Performance Charts */}
            {mainChartData && (
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Performance Metrics</h4>
                            </div>
                            <div className="card-body">
                                <Line 
                                    data={mainChartData}
                                    options={{
                                        responsive: true,
                                        interaction: {
                                            mode: 'index',
                                            intersect: false,
                                        },
                                        scales: {
                                            y: {
                                                type: 'linear',
                                                display: true,
                                                position: 'left',
                                            },
                                            fps: {
                                                type: 'linear',
                                                display: true,
                                                position: 'right',
                                                grid: {
                                                    drawOnChartArea: false,
                                                },
                                            },
                                        },
                                        plugins: {
                                            tooltip: {
                                                callbacks: {
                                                    label: function(context) {
                                                        const index = context.dataIndex;
                                                        if (sharedData && sharedData.runs && sharedData.runs[index]) {
                                                            const run = sharedData.runs[index];
                                                            if (run.screenshotPath) {
                                                                const baseUrl = config.apiUrl || window.location.origin;
                                                                const correctedPath = run.screenshotPath.replace('dynamic_path', sharedData.runId);
                                                                const screenshotUrl = `${baseUrl}/${correctedPath}`;
                                                                setHoveredScreenshot(screenshotUrl);
                                                            }
                                                        }
                                                        return context.dataset.label + ': ' + context.parsed.y;
                                                    }
                                                }
                                            }
                                        }
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Network Chart */}
            {networkChartData && (
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Network Usage</h4>
                            </div>
                            <div className="card-body">
                                <Line 
                                    data={networkChartData}
                                    options={{
                                        responsive: true,
                                        interaction: {
                                            mode: 'index',
                                            intersect: false,
                                        },
                                        plugins: {
                                            tooltip: {
                                                callbacks: {
                                                    label: function(context) {
                                                        const index = context.dataIndex;
                                                        if (sharedData && sharedData.runs && sharedData.runs[index]) {
                                                            const run = sharedData.runs[index];
                                                            if (run.screenshotPath) {
                                                                const baseUrl = config.apiUrl || window.location.origin;
                                                                const correctedPath = run.screenshotPath.replace('dynamic_path', sharedData.runId);
                                                                const screenshotUrl = `${baseUrl}/${correctedPath}`;
                                                                setHoveredScreenshot(screenshotUrl);
                                                            }
                                                        }
                                                        return context.dataset.label + ': ' + context.parsed.y + ' KB';
                                                    }
                                                }
                                            }
                                        }
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Battery Chart */}
            {batteryChartData && (
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Battery Status</h4>
                            </div>
                            <div className="card-body">
                                <Line 
                                    data={batteryChartData}
                                    options={{
                                        responsive: true,
                                        interaction: {
                                            mode: 'index',
                                            intersect: false,
                                        },
                                        scales: {
                                            y: {
                                                type: 'linear',
                                                display: true,
                                                position: 'left',
                                            },
                                            temp: {
                                                type: 'linear',
                                                display: true,
                                                position: 'right',
                                                grid: {
                                                    drawOnChartArea: false,
                                                },
                                            },
                                        },
                                        plugins: {
                                            tooltip: {
                                                callbacks: {
                                                    label: function(context) {
                                                        const index = context.dataIndex;
                                                        if (sharedData && sharedData.runs && sharedData.runs[index]) {
                                                            const run = sharedData.runs[index];
                                                            if (run.screenshotPath) {
                                                                const baseUrl = config.apiUrl || window.location.origin;
                                                                const correctedPath = run.screenshotPath.replace('dynamic_path', sharedData.runId);
                                                                const screenshotUrl = `${baseUrl}/${correctedPath}`;
                                                                setHoveredScreenshot(screenshotUrl);
                                                            }
                                                        }
                                                        return context.dataset.label + ': ' + context.parsed.y;
                                                    }
                                                }
                                            }
                                        }
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Screenshots */}
            {sharedData.screenshots && sharedData.screenshots.length > 0 && (
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Screenshots ({sharedData.screenshots.length})</h4>
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    {sharedData.screenshots.map((screenshot, index) => (
                                        <div key={index} className="col-md-3 mb-3">
                                            <div className="card">
                                                                                            <img 
                                                src={`${config.apiUrl || window.location.origin}/${screenshot.screenshotPath.replace('dynamic_path', sharedData.runId)}`} 
                                                className="card-img-top" 
                                                alt={`Screenshot ${index + 1}`}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => {
                                                    setSelectedScreenshot(screenshot);
                                                    setShowModal(true);
                                                }}
                                            />
                                                <div className="card-body">
                                                    <p className="card-text small">
                                                        {formatTimestamp(screenshot.timestamp)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Screenshot Modal */}
            {showModal && selectedScreenshot && (
                <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1">
                    <div className="modal-dialog modal-lg">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Screenshot</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
                            </div>
                            <div className="modal-body text-center">
                                <img 
                                    src={`${config.apiUrl || window.location.origin}/${selectedScreenshot.screenshotPath.replace('dynamic_path', sharedData.runId)}`} 
                                    className="img-fluid" 
                                    alt="Screenshot"
                                />
                                <p className="mt-3 text-muted">
                                    {formatTimestamp(selectedScreenshot.timestamp)}
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show"></div>
                </div>
            )}

            {/* Screenshot Hover Display */}
            {hoveredScreenshot && (
                <div 
                    className="screenshot-hover"
                    style={{
                        position: 'fixed',
                        top: mousePos.y + 10,
                        left: mousePos.x + 10,
                        zIndex: 9999,
                        backgroundColor: 'white',
                        border: '2px solid #007bff',
                        borderRadius: '8px',
                        padding: '5px',
                        boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
                        maxWidth: '300px',
                        maxHeight: '200px',
                        pointerEvents: 'none'
                    }}
                >
                    <img 
                        src={hoveredScreenshot} 
                        alt="Screenshot" 
                        style={{
                            width: '100%',
                            height: 'auto',
                            borderRadius: '4px'
                        }}
                    />
                </div>
            )}

            {/* Return to Dashboard */}
            <div className="row mb-4">
                <div className="col-12 text-center">
                    <a href="/" className="btn btn-primary">
                        <i className="bi bi-arrow-left"></i> Return to Dashboard
                    </a>
                </div>
            </div>
        </div>
    );
}

export default SharedRunView; 