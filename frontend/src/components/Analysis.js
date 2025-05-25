import React, { useState, useEffect } from 'react';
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
import './Analysis.css';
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

function Analysis() {
    const [permanentRuns, setPermanentRuns] = useState([]);
    const [allRuns, setAllRuns] = useState([]);
    const [selectedRun1, setSelectedRun1] = useState('');
    const [selectedRun2, setSelectedRun2] = useState('');
    const [run1Data, setRun1Data] = useState(null);
    const [run2Data, setRun2Data] = useState(null);
    const [uploadedZip1, setUploadedZip1] = useState(null);
    const [uploadedZip2, setUploadedZip2] = useState(null);
    const [uploadedZipSession1, setUploadedZipSession1] = useState(null);
    const [uploadedZipSession2, setUploadedZipSession2] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [screenshots1, setScreenshots1] = useState([]);
    const [screenshots2, setScreenshots2] = useState([]);
    const [hoveredChartIndex1, setHoveredChartIndex1] = useState(null);
    const [hoveredChartIndex2, setHoveredChartIndex2] = useState(null);
    const [hoveredScreenshotIndex1, setHoveredScreenshotIndex1] = useState(null);
    const [hoveredScreenshotIndex2, setHoveredScreenshotIndex2] = useState(null);
    const [hoveredScreenshot1, setHoveredScreenshot1] = useState(null);
    const [hoveredScreenshot2, setHoveredScreenshot2] = useState(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [startTimes1, setStartTimes1] = useState(null);
    const [startTimes2, setStartTimes2] = useState(null);
    const [exceptions1, setExceptions1] = useState([]);
    const [exceptions2, setExceptions2] = useState([]);
    const [hoveredScreenshots, setHoveredScreenshots] = useState({ run1: null, run2: null });
    const [selectedFileName1, setSelectedFileName1] = useState('');
    const [selectedFileName2, setSelectedFileName2] = useState('');
    const [selectedScreenshot, setSelectedScreenshot] = useState(null);
    const [showModal, setShowModal] = useState(false);

    // Define consistent colors for each run
    const run1Colors = {
        primary: 'rgba(75, 192, 192, 1)',    // Teal
        secondary: 'rgba(75, 192, 192, 0.7)', // Lighter teal
        tertiary: 'rgba(75, 192, 192, 0.4)',  // Even lighter teal
    };

    const run2Colors = {
        primary: 'rgba(255, 99, 132, 1)',    // Pink
        secondary: 'rgba(255, 99, 132, 0.7)', // Lighter pink
        tertiary: 'rgba(255, 99, 132, 0.4)',  // Even lighter pink
    };

    // Function to format dates in IST 
    const formatDateToIST = (date) => {
        if (!date) return '';
        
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
        
        return new Date(date).toLocaleString('en-IN', options);
    };
    
    // Function to get IST time for chart
    const getISTTimeForChart = (timestamp) => {
        const options = { 
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        };
        
        return new Date(timestamp).toLocaleString('en-IN', options);
    };

    // Main chart data for both runs
    const getMainChartData = (data, label) => {
        const colors = label === 'Run 1' ? run1Colors : run2Colors;
        // Ensure data is in chronological order (oldest to newest)
        const sortedData = [...data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        return {
            labels: sortedData.map((item) => getISTTimeForChart(item.timestamp)),
            datasets: [
                {
                    label: `${label} - CPU Usage`,
                    data: sortedData.map((item) => parseFloat(item.cpu)),
                    borderColor: colors.primary,
                    backgroundColor: colors.primary.replace('1)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
                {
                    label: `${label} - Memory Usage (MB)`,
                    data: sortedData.map((item) => parseFloat(item.memory)),
                    borderColor: colors.secondary,
                    backgroundColor: colors.secondary.replace('0.7)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
                {
                    label: `${label} - Frame Rate (FPS)`,
                    data: sortedData.map((item) => parseFloat(item.frameRate)),
                    borderColor: colors.tertiary,
                    backgroundColor: colors.tertiary.replace('0.4)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
            ],
        };
    };

    // Network chart data for both runs
    const getNetworkChartData = (data, label) => {
        const colors = label === 'Run 1' ? run1Colors : run2Colors;
        // Ensure data is in chronological order (oldest to newest)
        const sortedData = [...data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        return {
            labels: sortedData.map((item) => getISTTimeForChart(item.timestamp)),
            datasets: [
                {
                    label: `${label} - Network Rx (KB)`,
                    data: sortedData.map((item) => {
                        if (item.networkRx && item.networkRx !== 'N/A') {
                            const val = parseFloat(item.networkRx.toString().replace(' KB', ''));
                            return isNaN(val) ? null : val;
                        }
                        return null;
                    }),
                    borderColor: colors.primary,
                    backgroundColor: colors.primary.replace('1)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
                {
                    label: `${label} - Network Tx (KB)`,
                    data: sortedData.map((item) => {
                        if (item.networkTx && item.networkTx !== 'N/A') {
                            const val = parseFloat(item.networkTx.toString().replace(' KB', ''));
                            return isNaN(val) ? null : val;
                        }
                        return null;
                    }),
                    borderColor: colors.secondary,
                    backgroundColor: colors.secondary.replace('0.7)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
            ],
        };
    };

    // Battery chart data for both runs
    const getBatteryChartData = (data, label) => {
        const colors = label === 'Run 1' ? run1Colors : run2Colors;
        // Ensure data is in chronological order (oldest to newest)
        const sortedData = [...data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        return {
            labels: sortedData.map((item) => getISTTimeForChart(item.timestamp)),
            datasets: [
                {
                    label: `${label} - Battery Level (%)`,
                    data: sortedData.map((item) => parseFloat(item.batteryLevel)),
                    borderColor: colors.primary,
                    backgroundColor: colors.primary.replace('1)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
                {
                    label: `${label} - Battery Temp (°C)`,
                    data: sortedData.map((item) => parseFloat(item.batteryTemp)),
                    borderColor: colors.secondary,
                    backgroundColor: colors.secondary.replace('0.7)', '0.2)'),
                    fill: true,
                    tension: 0.4,
                },
            ],
        };
    };

    // Function to handle chart hover
    const handleChartHover = (index, isFirstRun) => {
        if (isFirstRun) {
            setHoveredChartIndex1(index);
            setHoveredScreenshotIndex1(index);
        } else {
            setHoveredChartIndex2(index);
            setHoveredScreenshotIndex2(index);
        }
    };

    // Function to handle screenshot hover
    const handleScreenshotHover = (index, isFirstRun) => {
        if (isFirstRun) {
            setHoveredScreenshotIndex1(index);
            setHoveredChartIndex1(index);
        } else {
            setHoveredScreenshotIndex2(index);
            setHoveredChartIndex2(index);
        }
    };

    const handleRunSelect = async (runId, isFirstRun) => {
        if (!runId) return;
        
        try {
            setIsLoading(true);
            setError('');
            
            // Fetch performance data
            const response = await axios.get(`${config.apiUrl}/api/runs`, {
                params: { runId }
            });
            
            // Fetch start times
            const startTimesResponse = await axios.get(`${config.apiUrl}/api/start-times/${runId}`);
            
            // Fetch exceptions
            const exceptionsResponse = await axios.get(`${config.apiUrl}/api/exceptions/${runId}`);

            // Fetch screenshots
            const screenshotsResponse = await axios.get(`${config.apiUrl}/api/screenshots/${runId}`);
            
            if (isFirstRun) {
                setRun1Data(response.data);
                setSelectedRun1(runId);
                setUploadedZip1(null);
                setUploadedZipSession1(null);
                setStartTimes1(startTimesResponse.data.data);
                setExceptions1(exceptionsResponse.data);
                setScreenshots1(screenshotsResponse.data);
            } else {
                setRun2Data(response.data);
                setSelectedRun2(runId);
                setUploadedZip2(null);
                setUploadedZipSession2(null);
                setStartTimes2(startTimesResponse.data.data);
                setExceptions2(exceptionsResponse.data);
                setScreenshots2(screenshotsResponse.data);
            }
        } catch (error) {
            console.error('Error fetching run data:', error);
            setError(`Failed to fetch data for run ${runId}`);
        } finally {
            setIsLoading(false);
        }
    };

    const handleZipUpload = async (event, isFirstRun) => {
        const file = event.target.files[0];
        if (!file) {
            // Clear filename if no file selected
            if (isFirstRun) {
                setSelectedFileName1('');
            } else {
                setSelectedFileName2('');
            }
            return;
        }

        // Validate file type
        if (!file.name.toLowerCase().endsWith('.zip')) {
            setError('Please upload a ZIP file');
            event.target.value = ''; // Reset file input
            if (isFirstRun) {
                setSelectedFileName1('');
            } else {
                setSelectedFileName2('');
            }
            return;
        }

        // Validate file size (50MB limit)
        if (file.size > 50 * 1024 * 1024) {
            setError('File size exceeds 50MB limit');
            event.target.value = ''; // Reset file input
            if (isFirstRun) {
                setSelectedFileName1('');
            } else {
                setSelectedFileName2('');
            }
            return;
        }

        // Set the selected file name
        if (isFirstRun) {
            setSelectedFileName1(file.name);
        } else {
            setSelectedFileName2(file.name);
        }

        try {
            setIsLoading(true);
            setError(''); // Clear any previous errors
            
            const formData = new FormData();
            formData.append('zipFile', file);

            const response = await axios.post(`${config.apiUrl}/api/analysis/upload-zip`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.data.success) {
                const { runData, startTimes, exceptions, sessionId } = response.data;
                
                if (isFirstRun) {
                    setRun1Data(runData);
                    setSelectedRun1('');
                    setUploadedZip1(true);
                    setUploadedZipSession1(sessionId);
                    setStartTimes1(startTimes);
                    setExceptions1(exceptions);
                } else {
                    setRun2Data(runData);
                    setSelectedRun2('');
                    setUploadedZip2(true);
                    setUploadedZipSession2(sessionId);
                    setStartTimes2(startTimes);
                    setExceptions2(exceptions);
                }
            } else {
                throw new Error(response.data.error || 'Failed to process ZIP file');
            }
        } catch (error) {
            console.error('Error uploading zip:', error);
            const errorMessage = error.response?.data?.error || error.message;
            setError(`Failed to upload and process ZIP file: ${errorMessage}`);
            // Clear filename on error
            if (isFirstRun) {
                setSelectedFileName1('');
            } else {
                setSelectedFileName2('');
            }
            event.target.value = ''; // Reset file input
        } finally {
            setIsLoading(false);
        }
    };

    const formatValue = (value, metric) => {
        if (!value) return '0';
        let numValue = parseFloat(value);
        switch (metric) {
            case 'memoryUsage':
                return `${(numValue > 1000000 ? numValue / 1000000 : numValue).toFixed(2)} MB`;
            case 'cpuUsage':
                return `${numValue.toFixed(2)}%`;
            case 'fps':
                return `${numValue.toFixed(2)} FPS`;
            case 'batteryLevel':
                return `${numValue.toFixed(2)}%`;
            case 'networkUsage':
                return `${(numValue > 1000 ? numValue / 1000 : numValue).toFixed(2)} KB`;
            default:
                return numValue.toFixed(2);
        }
    };

    const formatTimestamp = (timestamp) => {
        return new Date(timestamp).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const handleMouseMove = (e) => {
        setMousePos({ x: e.clientX, y: e.clientY });
    };

    useEffect(() => {
        window.addEventListener('mousemove', handleMouseMove);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
        };
    }, []);

    useEffect(() => {
        fetchRuns();
    }, []);

    const fetchRuns = async () => {
        try {
            // Fetch permanent runs
            const permanentResponse = await axios.get(`${config.apiUrl}/api/permanent-runs`);
            if (permanentResponse.data.success) {
                setPermanentRuns(permanentResponse.data.data);
            }

            // Fetch all runs
            const runsResponse = await axios.get(`${config.apiUrl}/api/runs`);
            if (runsResponse.data) {
                // Create a Map to store unique runs with the latest timestamp
                const runsMap = new Map();
                
                runsResponse.data.forEach(run => {
                    const existingRun = runsMap.get(run.runId);
                    if (!existingRun || new Date(run.timestamp) > new Date(existingRun.timestamp)) {
                        runsMap.set(run.runId, run);
                    }
                });

                // Convert Map back to array and sort by timestamp (newest first)
                const uniqueRuns = Array.from(runsMap.values())
                    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

                setAllRuns(uniqueRuns);
            }
        } catch (error) {
            console.error('Error fetching runs:', error);
            setError('Failed to fetch runs');
        }
    };

    const chartOptions = {
        responsive: true,
        plugins: {
            legend: { 
                position: 'top',
                labels: {
                    padding: 20,
                    usePointStyle: true,
                    font: {
                        size: 12
                    }
                }
            },
            tooltip: { 
                mode: 'index', 
                intersect: false,
                callbacks: {
                    label: function(context) {
                        const index = context.dataIndex;
                        // Get sorted data for both runs
                        const sortedRun1 = run1Data ? [...run1Data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)) : null;
                        const sortedRun2 = run2Data ? [...run2Data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)) : null;

                        // Update both screenshots based on the hovered index
                        let run1Screenshot = null;
                        let run2Screenshot = null;

                        if (sortedRun1 && index < sortedRun1.length) {
                            const item = sortedRun1[index];
                            run1Screenshot = uploadedZip1 
                                ? `${config.staticUrl}/${item.screenshotPath}`
                                : `${config.staticUrl}/images/${selectedRun1}/${item.screenshotPath.split('/').pop()}`;
                        }

                        if (sortedRun2 && index < sortedRun2.length) {
                            const item = sortedRun2[index];
                            run2Screenshot = uploadedZip2
                                ? `${config.staticUrl}/${item.screenshotPath}`
                                : `${config.staticUrl}/images/${selectedRun2}/${item.screenshotPath.split('/').pop()}`;
                        }

                        setHoveredScreenshots({
                            run1: run1Screenshot,
                            run2: run2Screenshot
                        });

                        // Update chart indices for timeline highlighting
                        handleChartHover(index, context.dataset.label.startsWith('Run 1'));

                        let label = context.dataset.label || '';
                        if (label) {
                            label += ': ';
                        }
                        label += context.parsed.y;
                        return label;
                    }
                }
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                },
                ticks: {
                    maxRotation: 45,
                    minRotation: 45
                }
            },
            y: { 
                beginAtZero: true,
                grid: {
                    color: 'rgba(0, 0, 0, 0.1)'
                }
            }
        },
        interaction: {
            mode: 'nearest',
            axis: 'x',
            intersect: false
        },
        onHover: (event, elements, chart) => {
            if (!elements.length) {
                setHoveredScreenshots({ run1: null, run2: null });
                setHoveredChartIndex1(null);
                setHoveredChartIndex2(null);
            }
        }
    };

    // Add CSS for hover preview
    const hoverPreviewStyle = {
        position: 'fixed',
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 1000,
        display: 'flex',
        gap: '20px',
        padding: '10px',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)',
        borderRadius: '8px',
        pointerEvents: 'none'
    };

    const styles = {
        selectedFile: {
            fontSize: '0.9rem',
            padding: '4px 8px',
            borderRadius: '4px',
            backgroundColor: '#e9ecef',
            display: 'inline-block'
        }
    };

    // Add modal styles
    const modalStyles = {
        modal: {
            display: showModal ? 'block' : 'none',
            position: 'fixed',
            zIndex: 1050,
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0,0,0,0.7)',
            overflow: 'auto'
        },
        modalContent: {
            position: 'relative',
            margin: '50px auto',
            padding: '20px',
            maxWidth: '90%',
            maxHeight: '90vh',
            backgroundColor: '#fff',
            borderRadius: '8px',
            textAlign: 'center'
        },
        closeButton: {
            position: 'absolute',
            right: '15px',
            top: '10px',
            fontSize: '24px',
            fontWeight: 'bold',
            cursor: 'pointer',
            color: '#666',
            border: 'none',
            background: 'none',
            padding: '5px 10px'
        },
        modalImage: {
            maxWidth: '100%',
            maxHeight: 'calc(90vh - 100px)',
            objectFit: 'contain'
        },
        timestamp: {
            marginTop: '10px',
            color: '#666',
            fontSize: '14px'
        }
    };

    // Add helper function to format milliseconds
    const formatMilliseconds = (ms) => {
        if (!ms || ms === 'N/A') return 'N/A';
        const seconds = Math.floor(ms / 1000);
        const milliseconds = ms % 1000;
        return `${seconds}.${milliseconds.toString().padStart(3, '0')}s`;
    };

    return (
        <>
            <Navbar />
            <div className="container mt-4">
                <div className="row mb-4">
                    <div className="col-md-12">
                        <div className="card">
                            <div className="card-header d-flex justify-content-between align-items-center">
                                <h5 className="mb-0">Run Selection</h5>
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    <div className="col-md-6">
                                        <h6>First Run</h6>
                                        <select 
                                            className="form-select mb-3"
                                            value={selectedRun1}
                                            onChange={(e) => handleRunSelect(e.target.value, true)}
                                            disabled={uploadedZip1}
                                        >
                                            <option value="">Select a run...</option>
                                            <optgroup label="Permanent Runs">
                                                {permanentRuns.map(run => (
                                                    <option key={`perm1-${run.runId}`} value={run.runId}>
                                                        📌 {run.label} ({formatDateToIST(run.savedAt)})
                                                    </option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="All Runs">
                                                {allRuns
                                                    .filter(run => !permanentRuns.some(pRun => pRun.runId === run.runId))
                                                    .map(run => (
                                                        <option key={`reg1-${run.runId}`} value={run.runId}>
                                                            {run.runId} ({formatDateToIST(run.timestamp)})
                                                        </option>
                                                    ))}
                                            </optgroup>
                                        </select>
                                        <div className="mb-3">
                                            <div className="divider">OR</div>
                                            <div className="upload-container">
                                                <input 
                                                    type="file" 
                                                    accept=".zip"
                                                    onChange={(e) => handleZipUpload(e, true)}
                                                    className="form-control"
                                                    disabled={selectedRun1}
                                                />
                                                {selectedFileName1 && (
                                                    <div className="selected-file mt-2">
                                                        <span className="badge bg-info text-dark">
                                                            <i className="bi bi-file-earmark-zip"></i> {selectedFileName1}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-md-6">
                                        <h6>Second Run</h6>
                                        <select 
                                            className="form-select mb-3"
                                            value={selectedRun2}
                                            onChange={(e) => handleRunSelect(e.target.value, false)}
                                            disabled={uploadedZip2}
                                        >
                                            <option value="">Select a run...</option>
                                            <optgroup label="Permanent Runs">
                                                {permanentRuns.map(run => (
                                                    <option key={`perm2-${run.runId}`} value={run.runId}>
                                                        📌 {run.label} ({formatDateToIST(run.savedAt)})
                                                    </option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="All Runs">
                                                {allRuns
                                                    .filter(run => !permanentRuns.some(pRun => pRun.runId === run.runId))
                                                    .map(run => (
                                                        <option key={`reg2-${run.runId}`} value={run.runId}>
                                                            {run.runId} ({formatDateToIST(run.timestamp)})
                                                        </option>
                                                    ))}
                                            </optgroup>
                                        </select>
                                        <div className="mb-3">
                                            <div className="divider">OR</div>
                                            <div className="upload-container">
                                                <input 
                                                    type="file" 
                                                    accept=".zip"
                                                    onChange={(e) => handleZipUpload(e, false)}
                                                    className="form-control"
                                                    disabled={selectedRun2}
                                                />
                                                {selectedFileName2 && (
                                                    <div className="selected-file mt-2">
                                                        <span className="badge bg-info text-dark">
                                                            <i className="bi bi-file-earmark-zip"></i> {selectedFileName2}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {isLoading && (
                    <div className="loading-overlay">
                        <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Loading...</span>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="alert alert-danger alert-dismissible fade show" role="alert">
                        {error}
                        <button type="button" className="btn-close" onClick={() => setError('')}></button>
                    </div>
                )}

                {(run1Data || run2Data) && (
                    <>
                        {/* Screenshot Timelines - Moved above charts */}
                        <div className="row mb-4">
                            <div className="col-12">
                                <div className="card">
                                    <div className="card-header">
                                        <h5 className="mb-0">Screenshot Timeline</h5>
                                    </div>
                                    <div className="card-body">
                                        {/* Run 1 Screenshots */}
                                        <div className="mb-4">
                                            <h6 className="text-center mb-3">Run 1 Screenshots</h6>
                                            <div className="screenshot-timeline">
                                                {run1Data && [...run1Data]
                                                    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
                                                    .map((item, index) => {
                                                        let screenshotPath;
                                                        if (uploadedZip1) {
                                                            screenshotPath = `${config.staticUrl}/${item.screenshotPath}`;
                                                        } else {
                                                            const filename = item.screenshotPath.split('/').pop();
                                                            screenshotPath = `${config.staticUrl}/images/${selectedRun1}/${filename}`;
                                                        }
                                                        return (
                                                            <div 
                                                                key={`ss1-${index}`}
                                                                className={`screenshot-thumbnail ${hoveredChartIndex1 === index ? 'active' : ''}`}
                                                                onMouseEnter={() => handleScreenshotHover(index, true)}
                                                                onMouseLeave={() => handleScreenshotHover(null, true)}
                                                                onClick={() => {
                                                                    setSelectedScreenshot({
                                                                        url: screenshotPath,
                                                                        timestamp: item.timestamp
                                                                    });
                                                                    setShowModal(true);
                                                                }}
                                                                style={{ cursor: 'pointer' }}
                                                            >
                                                                <img 
                                                                    src={screenshotPath}
                                                                    alt={`Screenshot ${index + 1}`}
                                                                    className="img-fluid"
                                                                    onError={(e) => {
                                                                        console.error('Failed to load image:', screenshotPath);
                                                                        e.target.style.display = 'none';
                                                                    }}
                                                                />
                                                                <div className="timestamp">{new Date(item.timestamp).toLocaleTimeString()}</div>
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                        </div>

                                        {/* Run 2 Screenshots */}
                                        <div>
                                            <h6 className="text-center mb-3">Run 2 Screenshots</h6>
                                            <div className="screenshot-timeline">
                                                {run2Data && [...run2Data]
                                                    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
                                                    .map((item, index) => {
                                                        let screenshotPath;
                                                        if (uploadedZip2) {
                                                            screenshotPath = `${config.staticUrl}/${item.screenshotPath}`;
                                                        } else {
                                                            const filename = item.screenshotPath.split('/').pop();
                                                            screenshotPath = `${config.staticUrl}/images/${selectedRun2}/${filename}`;
                                                        }
                                                        return (
                                                            <div 
                                                                key={`ss2-${index}`}
                                                                className={`screenshot-thumbnail ${hoveredChartIndex2 === index ? 'active' : ''}`}
                                                                onMouseEnter={() => handleScreenshotHover(index, false)}
                                                                onMouseLeave={() => handleScreenshotHover(null, false)}
                                                                onClick={() => {
                                                                    setSelectedScreenshot({
                                                                        url: screenshotPath,
                                                                        timestamp: item.timestamp
                                                                    });
                                                                    setShowModal(true);
                                                                }}
                                                                style={{ cursor: 'pointer' }}
                                                            >
                                                                <img 
                                                                    src={screenshotPath}
                                                                    alt={`Screenshot ${index + 1}`}
                                                                    className="img-fluid"
                                                                    onError={(e) => {
                                                                        console.error('Failed to load image:', screenshotPath);
                                                                        e.target.style.display = 'none';
                                                                    }}
                                                                />
                                                                <div className="timestamp">{new Date(item.timestamp).toLocaleTimeString()}</div>
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="row mb-4">
                            <div className="col-12">
                                <h3>Performance Charts</h3>
                                <div 
                                    className="chart-container mb-4" 
                                    onMouseLeave={() => {
                                        setHoveredScreenshots({ run1: null, run2: null });
                                        setHoveredChartIndex1(null);
                                        setHoveredChartIndex2(null);
                                    }}
                                >
                                    <h5>CPU, Memory & Frame Rate</h5>
                                    <Line 
                                        data={{
                                            labels: run1Data?.map(item => getISTTimeForChart(item.timestamp)) || [],
                                            datasets: [
                                                ...(run1Data ? getMainChartData(run1Data, 'Run 1').datasets : []),
                                                ...(run2Data ? getMainChartData(run2Data, 'Run 2').datasets : [])
                                            ]
                                        }} 
                                        options={chartOptions} 
                                    />
                                </div>

                                <div 
                                    className="chart-container mb-4"
                                    onMouseLeave={() => {
                                        setHoveredScreenshots({ run1: null, run2: null });
                                        setHoveredChartIndex1(null);
                                        setHoveredChartIndex2(null);
                                    }}
                                >
                                    <h5>Battery Metrics</h5>
                                    <Line 
                                        data={{
                                            labels: run1Data?.map(item => getISTTimeForChart(item.timestamp)) || [],
                                            datasets: [
                                                ...(run1Data ? getBatteryChartData(run1Data, 'Run 1').datasets : []),
                                                ...(run2Data ? getBatteryChartData(run2Data, 'Run 2').datasets : [])
                                            ]
                                        }} 
                                        options={chartOptions} 
                                    />
                                </div>

                                <div 
                                    className="chart-container mb-4"
                                    onMouseLeave={() => {
                                        setHoveredScreenshots({ run1: null, run2: null });
                                        setHoveredChartIndex1(null);
                                        setHoveredChartIndex2(null);
                                    }}
                                >
                                    <h5>Network Usage</h5>
                                    <Line 
                                        data={{
                                            labels: run1Data?.map(item => getISTTimeForChart(item.timestamp)) || [],
                                            datasets: [
                                                ...(run1Data ? getNetworkChartData(run1Data, 'Run 1').datasets : []),
                                                ...(run2Data ? getNetworkChartData(run2Data, 'Run 2').datasets : [])
                                            ]
                                        }} 
                                        options={chartOptions} 
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="row mb-4">
                            <div className="col-md-6">
                                {run1Data && (
                                    <div className="card">
                                        <div className="card-header">
                                            <h5 className="mb-0">Run 1 Statistics</h5>
                                        </div>
                                        <div className="card-body">
                                            <div className="table-responsive">
                                                <table className="table table-bordered">
                                                    <thead className="table-dark">
                                                        <tr>
                                                            <th>Metric</th>
                                                            <th>Average</th>
                                                            <th>Min</th>
                                                            <th>Max</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr>
                                                            <td>CPU Usage (%)</td>
                                                            <td>{(run1Data.reduce((sum, item) => sum + parseFloat(item.cpu), 0) / run1Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run1Data.map(item => parseFloat(item.cpu))).toFixed(2)}</td>
                                                            <td>{Math.max(...run1Data.map(item => parseFloat(item.cpu))).toFixed(2)}</td>
                                                        </tr>
                                                        <tr>
                                                            <td>Memory Usage (MB)</td>
                                                            <td>{(run1Data.reduce((sum, item) => sum + parseFloat(item.memory), 0) / run1Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run1Data.map(item => parseFloat(item.memory))).toFixed(2)}</td>
                                                            <td>{Math.max(...run1Data.map(item => parseFloat(item.memory))).toFixed(2)}</td>
                                                        </tr>
                                                        <tr>
                                                            <td>Frame Rate (FPS)</td>
                                                            <td>{(run1Data.reduce((sum, item) => sum + parseFloat(item.frameRate), 0) / run1Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run1Data.map(item => parseFloat(item.frameRate))).toFixed(2)}</td>
                                                            <td>{Math.max(...run1Data.map(item => parseFloat(item.frameRate))).toFixed(2)}</td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="col-md-6">
                                {run2Data && (
                                    <div className="card">
                                        <div className="card-header">
                                            <h5 className="mb-0">Run 2 Statistics</h5>
                                        </div>
                                        <div className="card-body">
                                            <div className="table-responsive">
                                                <table className="table table-bordered">
                                                    <thead className="table-dark">
                                                        <tr>
                                                            <th>Metric</th>
                                                            <th>Average</th>
                                                            <th>Min</th>
                                                            <th>Max</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr>
                                                            <td>CPU Usage (%)</td>
                                                            <td>{(run2Data.reduce((sum, item) => sum + parseFloat(item.cpu), 0) / run2Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run2Data.map(item => parseFloat(item.cpu))).toFixed(2)}</td>
                                                            <td>{Math.max(...run2Data.map(item => parseFloat(item.cpu))).toFixed(2)}</td>
                                                        </tr>
                                                        <tr>
                                                            <td>Memory Usage (MB)</td>
                                                            <td>{(run2Data.reduce((sum, item) => sum + parseFloat(item.memory), 0) / run2Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run2Data.map(item => parseFloat(item.memory))).toFixed(2)}</td>
                                                            <td>{Math.max(...run2Data.map(item => parseFloat(item.memory))).toFixed(2)}</td>
                                                        </tr>
                                                        <tr>
                                                            <td>Frame Rate (FPS)</td>
                                                            <td>{(run2Data.reduce((sum, item) => sum + parseFloat(item.frameRate), 0) / run2Data.length).toFixed(2)}</td>
                                                            <td>{Math.min(...run2Data.map(item => parseFloat(item.frameRate))).toFixed(2)}</td>
                                                            <td>{Math.max(...run2Data.map(item => parseFloat(item.frameRate))).toFixed(2)}</td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="row mb-4">
                            <div className="col-md-6">
                                <div className="card">
                                    <div className="card-header">
                                        <h5 className="mb-0">Run 1 Start Times</h5>
                                    </div>
                                    <div className="card-body">
                                        <div className="table-responsive">
                                            <table className="table table-bordered">
                                                <thead className="table-dark">
                                                    <tr>
                                                        <th></th>
                                                        <th>Total Time</th>
                                                        <th>Wait Time</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td><strong>Cold Start</strong></td>
                                                        <td>{formatMilliseconds(startTimes1?.coldStartTime?.total)}</td>
                                                        <td>{formatMilliseconds(startTimes1?.coldStartTime?.wait)}</td>
                                                    </tr>
                                                    <tr>
                                                        <td><strong>Warm Start</strong></td>
                                                        <td>{formatMilliseconds(startTimes1?.warmStartTime?.total)}</td>
                                                        <td>{formatMilliseconds(startTimes1?.warmStartTime?.wait)}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="card">
                                    <div className="card-header">
                                        <h5 className="mb-0">Run 2 Start Times</h5>
                                    </div>
                                    <div className="card-body">
                                        <div className="table-responsive">
                                            <table className="table table-bordered">
                                                <thead className="table-dark">
                                                    <tr>
                                                        <th></th>
                                                        <th>Total Time</th>
                                                        <th>Wait Time</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td><strong>Cold Start</strong></td>
                                                        <td>{formatMilliseconds(startTimes2?.coldStartTime?.total)}</td>
                                                        <td>{formatMilliseconds(startTimes2?.coldStartTime?.wait)}</td>
                                                    </tr>
                                                    <tr>
                                                        <td><strong>Warm Start</strong></td>
                                                        <td>{formatMilliseconds(startTimes2?.warmStartTime?.total)}</td>
                                                        <td>{formatMilliseconds(startTimes2?.warmStartTime?.wait)}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="row mb-4">
                            <div className="col-12">
                                <div className="card">
                                    <div className="card-header">
                                        <h5 className="mb-0">Real-Time Data Comparison</h5>
                                    </div>
                                    <div className="card-body">
                                        <div className="row comparison-container">
                                            <div className="col-md-6">
                                                <h6 className="text-center mb-3">Run 1</h6>
                                                <div className="table-responsive">
                                                    <table className="table table-bordered comparison-table">
                                                        <thead className="table-dark">
                                                            <tr>
                                                                <th>Timestamp (IST)</th>
                                                                <th>Metrics</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {run1Data && run1Data.map((item, index) => (
                                                                <tr key={`run1-${index}`}>
                                                                    <td>{formatDateToIST(item.timestamp)}</td>
                                                                    <td className="metrics-cell">
                                                                        <div><strong>CPU:</strong> {item.cpu}</div>
                                                                        <div><strong>Memory:</strong> {item.memory}</div>
                                                                        <div><strong>Frame Rate:</strong> {item.frameRate}</div>
                                                                        <div><strong>Battery Level:</strong> {item.batteryLevel}</div>
                                                                        <div><strong>Battery Temp:</strong> {item.batteryTemp}</div>
                                                                        <div><strong>Network Rx:</strong> {item.networkRx}</div>
                                                                        <div><strong>Network Tx:</strong> {item.networkTx}</div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                            <div className="col-md-6">
                                                <h6 className="text-center mb-3">Run 2</h6>
                                                <div className="table-responsive">
                                                    <table className="table table-bordered comparison-table">
                                                        <thead className="table-dark">
                                                            <tr>
                                                                <th>Timestamp (IST)</th>
                                                                <th>Metrics</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {run2Data && run2Data.map((item, index) => (
                                                                <tr key={`run2-${index}`}>
                                                                    <td>{formatDateToIST(item.timestamp)}</td>
                                                                    <td className="metrics-cell">
                                                                        <div><strong>CPU:</strong> {item.cpu}</div>
                                                                        <div><strong>Memory:</strong> {item.memory}</div>
                                                                        <div><strong>Frame Rate:</strong> {item.frameRate}</div>
                                                                        <div><strong>Battery Level:</strong> {item.batteryLevel}</div>
                                                                        <div><strong>Battery Temp:</strong> {item.batteryTemp}</div>
                                                                        <div><strong>Network Rx:</strong> {item.networkRx}</div>
                                                                        <div><strong>Network Tx:</strong> {item.networkTx}</div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {(hoveredScreenshots.run1 || hoveredScreenshots.run2) && (
                    <div style={{
                        ...hoverPreviewStyle,
                        left: '50%',
                        transform: 'translate(-50%, -50%)'
                    }}>
                        {hoveredScreenshots.run1 && (
                            <div>
                                <h6 className="text-center mb-2" style={{ color: run1Colors.primary }}>Run 1</h6>
                                <img 
                                    src={hoveredScreenshots.run1}
                                    alt="Run 1 Preview"
                                    style={{ maxHeight: '300px', maxWidth: '300px', objectFit: 'contain' }}
                                />
                            </div>
                        )}
                        {hoveredScreenshots.run2 && (
                            <div>
                                <h6 className="text-center mb-2" style={{ color: run2Colors.primary }}>Run 2</h6>
                                <img 
                                    src={hoveredScreenshots.run2}
                                    alt="Run 2 Preview"
                                    style={{ maxHeight: '300px', maxWidth: '300px', objectFit: 'contain' }}
                                />
                            </div>
                        )}
                    </div>
                )}

                {showModal && (
                    <div style={modalStyles.modal} onClick={() => setShowModal(false)}>
                        <div style={modalStyles.modalContent} onClick={e => e.stopPropagation()}>
                            <button 
                                style={modalStyles.closeButton} 
                                onClick={() => setShowModal(false)}
                            >
                                ×
                            </button>
                            {selectedScreenshot && (
                                <>
                                    <img 
                                        src={selectedScreenshot.url} 
                                        alt="Screenshot Full Size" 
                                        style={modalStyles.modalImage}
                                    />
                                    <div style={modalStyles.timestamp}>
                                        {formatDateToIST(selectedScreenshot.timestamp)}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

export default Analysis; 