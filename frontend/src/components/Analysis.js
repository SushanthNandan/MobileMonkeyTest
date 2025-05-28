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
    
    // Add state for info tooltips
    const [showInfoTooltips, setShowInfoTooltips] = useState({
        overview: false,
        runSelection: false,
        screenshots: false,
        charts: false,
        statistics: false,
        startTimes: false,
        comparison: false
    });

    // Function to toggle info tooltips
    const toggleInfoTooltip = (section) => {
        setShowInfoTooltips(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    // Function to close all tooltips when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.info-tooltip-container')) {
                setShowInfoTooltips({
                    overview: false,
                    runSelection: false,
                    screenshots: false,
                    charts: false,
                    statistics: false,
                    startTimes: false,
                    comparison: false
                });
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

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
                {/* Overview Section */}
                <div className="row mb-4">
                    <div className="col-md-12">
                        <div className="card border-primary">
                            <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                                <h4 className="mb-0">
                                    <i className="bi bi-graph-up me-2"></i>
                                    Smart Monkey Analysis Dashboard
                                </h4>
                                <div className="info-tooltip-container">
                                    <button 
                                        type="button" 
                                        className="btn btn-sm btn-light text-primary" 
                                        style={{ 
                                            padding: '2px 6px', 
                                            fontSize: '12px', 
                                            borderRadius: '50%', 
                                            width: '24px', 
                                            height: '24px', 
                                            lineHeight: '12px',
                                            border: 'none'
                                        }}
                                        onClick={() => toggleInfoTooltip('overview')}
                                        title="How it works"
                                    >
                                        i
                                    </button>
                                    
                                    {showInfoTooltips.overview && (
                                        <div 
                                            className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                            style={{ 
                                                width: '400px', 
                                                top: '100%', 
                                                right: '0', 
                                                zIndex: 1000,
                                                fontSize: '14px',
                                                marginTop: '5px'
                                            }}
                                        >
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <h6 className="mb-0 text-primary">How Analysis Works</h6>
                                                <button 
                                                    className="btn btn-sm btn-link p-0 text-dark" 
                                                    onClick={() => toggleInfoTooltip('overview')}
                                                    style={{ fontSize: '16px', lineHeight: '1' }}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                            <div className="small text-dark">
                                                <p className="mb-2"><strong>Purpose:</strong> Compare performance metrics between two test runs to identify improvements or regressions.</p>
                                                <p className="mb-2"><strong>Data Sources:</strong></p>
                                                <ul className="mb-2 ps-3">
                                                    <li>Saved permanent runs from the main dashboard</li>
                                                    <li>Recent test runs from your current session</li>
                                                    <li>Uploaded ZIP files from external sources</li>
                                                </ul>
                                                <p className="mb-2"><strong>Key Features:</strong></p>
                                                <ul className="mb-0 ps-3">
                                                    <li>Side-by-side performance comparison</li>
                                                    <li>Interactive charts with screenshot previews</li>
                                                    <li>Statistical analysis (avg, min, max)</li>
                                                    <li>App start time comparisons</li>
                                                    <li>Real-time data correlation</li>
                                                </ul>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    <div className="col-md-8">
                                        <h5 className="text-primary mb-3">Welcome to Performance Analysis</h5>
                                        <p className="mb-2">
                                            This dashboard allows you to compare performance metrics between two test runs to identify 
                                            improvements, regressions, or patterns in your app's behavior.
                                        </p>
                                        <div className="row">
                                            <div className="col-md-6">
                                                <h6 className="text-success">✓ What you can do:</h6>
                                                <ul className="small">
                                                    <li>Compare CPU, Memory, and Frame Rate</li>
                                                    <li>Analyze battery and network usage</li>
                                                    <li>View synchronized screenshots</li>
                                                    <li>Compare app start times</li>
                                                    <li>Upload external test data</li>
                                                </ul>
                                            </div>
                                            <div className="col-md-6">
                                                <h6 className="text-info">💡 Pro Tips:</h6>
                                                <ul className="small">
                                                    <li>Use permanent runs for baseline comparisons</li>
                                                    <li>Hover over charts to see screenshots</li>
                                                    <li>Click screenshots for full-size view</li>
                                                    <li>Compare similar test scenarios</li>
                                                    <li>Look for patterns in performance data</li>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-md-4">
                                        <div className="bg-light p-3 rounded">
                                            <h6 className="text-primary mb-2">Quick Start Guide:</h6>
                                            <ol className="small mb-0">
                                                <li>Select two runs to compare</li>
                                                <li>Review the performance charts</li>
                                                <li>Check statistical differences</li>
                                                <li>Analyze start time variations</li>
                                                <li>Export findings for reports</li>
                                            </ol>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="row mb-4">
                    <div className="col-md-12">
                        <div className="card">
                            <div className="card-header d-flex justify-content-between align-items-center">
                                <h5 className="mb-0">Run Selection</h5>
                                <div className="info-tooltip-container">
                                    <button 
                                        type="button" 
                                        className="btn btn-sm btn-info text-white" 
                                        style={{ 
                                            padding: '2px 6px', 
                                            fontSize: '12px', 
                                            borderRadius: '50%', 
                                            width: '20px', 
                                            height: '20px', 
                                            lineHeight: '12px',
                                            border: 'none'
                                        }}
                                        onClick={() => toggleInfoTooltip('runSelection')}
                                        title="Run selection help"
                                    >
                                        i
                                    </button>
                                    
                                    {showInfoTooltips.runSelection && (
                                        <div 
                                            className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                            style={{ 
                                                width: '350px', 
                                                top: '100%', 
                                                right: '0', 
                                                zIndex: 1000,
                                                fontSize: '14px',
                                                marginTop: '5px'
                                            }}
                                        >
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <h6 className="mb-0">Run Selection Guide</h6>
                                                <button 
                                                    className="btn btn-sm btn-link p-0" 
                                                    onClick={() => toggleInfoTooltip('runSelection')}
                                                    style={{ fontSize: '16px', lineHeight: '1' }}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                            <div className="small">
                                                <p className="mb-2"><strong>Permanent Runs (📌):</strong> Saved runs that won't be deleted. Best for baseline comparisons.</p>
                                                <p className="mb-2"><strong>Recent Runs:</strong> Latest test runs from your current session.</p>
                                                <p className="mb-2"><strong>ZIP Upload:</strong> Upload test data from external sources or previous sessions.</p>
                                                <p className="mb-0"><strong>Tip:</strong> Compare runs with similar test conditions for meaningful results.</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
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
                                    <div className="card-header d-flex justify-content-between align-items-center">
                                        <h5 className="mb-0">Screenshot Timeline</h5>
                                        <div className="info-tooltip-container">
                                            <button 
                                                type="button" 
                                                className="btn btn-sm btn-info text-white" 
                                                style={{ 
                                                    padding: '2px 6px', 
                                                    fontSize: '12px', 
                                                    borderRadius: '50%', 
                                                    width: '20px', 
                                                    height: '20px', 
                                                    lineHeight: '12px',
                                                    border: 'none'
                                                }}
                                                onClick={() => toggleInfoTooltip('screenshots')}
                                                title="Screenshot timeline help"
                                            >
                                                i
                                            </button>
                                            
                                            {showInfoTooltips.screenshots && (
                                                <div 
                                                    className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                                    style={{ 
                                                        width: '350px', 
                                                        top: '100%', 
                                                        right: '0', 
                                                        zIndex: 1000,
                                                        fontSize: '14px',
                                                        marginTop: '5px'
                                                    }}
                                                >
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <h6 className="mb-0">Screenshot Timeline</h6>
                                                        <button 
                                                            className="btn btn-sm btn-link p-0" 
                                                            onClick={() => toggleInfoTooltip('screenshots')}
                                                            style={{ fontSize: '16px', lineHeight: '1' }}
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                    <div className="small">
                                                        <p className="mb-2"><strong>Interactive Screenshots:</strong> Visual timeline of app screens during test execution.</p>
                                                        <p className="mb-2"><strong>How to use:</strong></p>
                                                        <ul className="mb-2 ps-3">
                                                            <li>Click any screenshot for full-size view</li>
                                                            <li>Hover over charts to highlight corresponding screenshots</li>
                                                            <li>Screenshots are synchronized with performance data</li>
                                                            <li>Timestamps show when each screen was captured</li>
                                                        </ul>
                                                        <p className="mb-0"><strong>Analysis tip:</strong> Look for UI changes that correlate with performance spikes or drops.</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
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
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <h3>Performance Charts</h3>
                                    <div className="info-tooltip-container">
                                        <button 
                                            type="button" 
                                            className="btn btn-sm btn-info text-white" 
                                            style={{ 
                                                padding: '2px 6px', 
                                                fontSize: '12px', 
                                                borderRadius: '50%', 
                                                width: '20px', 
                                                height: '20px', 
                                                lineHeight: '12px',
                                                border: 'none'
                                            }}
                                            onClick={() => toggleInfoTooltip('charts')}
                                            title="Charts help"
                                        >
                                            i
                                        </button>
                                        
                                        {showInfoTooltips.charts && (
                                            <div 
                                                className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                                style={{ 
                                                    width: '400px', 
                                                    top: '100%', 
                                                    right: '0', 
                                                    zIndex: 1000,
                                                    fontSize: '14px',
                                                    marginTop: '5px'
                                                }}
                                            >
                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                    <h6 className="mb-0">Performance Charts Guide</h6>
                                                    <button 
                                                        className="btn btn-sm btn-link p-0" 
                                                        onClick={() => toggleInfoTooltip('charts')}
                                                        style={{ fontSize: '16px', lineHeight: '1' }}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                                <div className="small">
                                                    <p className="mb-2"><strong>Chart Types:</strong></p>
                                                    <ul className="mb-2 ps-3">
                                                        <li><strong>CPU, Memory & Frame Rate:</strong> Core performance metrics</li>
                                                        <li><strong>Battery Metrics:</strong> Power consumption and temperature</li>
                                                        <li><strong>Network Usage:</strong> Data transmission (Rx/Tx)</li>
                                                    </ul>
                                                    <p className="mb-2"><strong>Color Coding:</strong></p>
                                                    <ul className="mb-2 ps-3">
                                                        <li><span style={{color: 'rgba(75, 192, 192, 1)'}}>■</span> Teal lines = Run 1 data</li>
                                                        <li><span style={{color: 'rgba(255, 99, 132, 1)'}}>■</span> Pink lines = Run 2 data</li>
                                                    </ul>
                                                    <p className="mb-2"><strong>Interactive Features:</strong></p>
                                                    <ul className="mb-0 ps-3">
                                                        <li>Hover over data points to see screenshots</li>
                                                        <li>Compare trends between runs</li>
                                                        <li>Identify performance bottlenecks</li>
                                                        <li>Correlate metrics with app behavior</li>
                                                    </ul>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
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
                                        <div className="card-header d-flex justify-content-between align-items-center">
                                            <h5 className="mb-0">Run 1 Statistics</h5>
                                            <div className="info-tooltip-container">
                                                <button 
                                                    type="button" 
                                                    className="btn btn-sm btn-info text-white" 
                                                    style={{ 
                                                        padding: '2px 6px', 
                                                        fontSize: '12px', 
                                                        borderRadius: '50%', 
                                                        width: '20px', 
                                                        height: '20px', 
                                                        lineHeight: '12px',
                                                        border: 'none'
                                                    }}
                                                    onClick={() => toggleInfoTooltip('statistics')}
                                                    title="Statistics help"
                                                >
                                                    i
                                                </button>
                                                
                                                {showInfoTooltips.statistics && (
                                                    <div 
                                                        className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                                        style={{ 
                                                            width: '350px', 
                                                            top: '100%', 
                                                            right: '0', 
                                                            zIndex: 1000,
                                                            fontSize: '14px',
                                                            marginTop: '5px'
                                                        }}
                                                    >
                                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                                            <h6 className="mb-0">Statistics Guide</h6>
                                                            <button 
                                                                className="btn btn-sm btn-link p-0" 
                                                                onClick={() => toggleInfoTooltip('statistics')}
                                                                style={{ fontSize: '16px', lineHeight: '1' }}
                                                            >
                                                                ×
                                                            </button>
                                                        </div>
                                                        <div className="small">
                                                            <p className="mb-2"><strong>Statistical Metrics:</strong></p>
                                                            <ul className="mb-2 ps-3">
                                                                <li><strong>Average:</strong> Mean value across the test duration</li>
                                                                <li><strong>Minimum:</strong> Lowest recorded value</li>
                                                                <li><strong>Maximum:</strong> Highest recorded value</li>
                                                            </ul>
                                                            <p className="mb-2"><strong>Comparison Tips:</strong></p>
                                                            <ul className="mb-0 ps-3">
                                                                <li>Lower CPU/Memory averages = better efficiency</li>
                                                                <li>Higher Frame Rate averages = smoother performance</li>
                                                                <li>Compare min/max ranges for stability</li>
                                                                <li>Look for significant differences between runs</li>
                                                            </ul>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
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
                                    <div className="card-header d-flex justify-content-between align-items-center">
                                        <h5 className="mb-0">Run 1 Start Times</h5>
                                        <div className="info-tooltip-container">
                                            <button 
                                                type="button" 
                                                className="btn btn-sm btn-info text-white" 
                                                style={{ 
                                                    padding: '2px 6px', 
                                                    fontSize: '12px', 
                                                    borderRadius: '50%', 
                                                    width: '20px', 
                                                    height: '20px', 
                                                    lineHeight: '12px',
                                                    border: 'none'
                                                }}
                                                onClick={() => toggleInfoTooltip('startTimes')}
                                                title="Start times help"
                                            >
                                                i
                                            </button>
                                            
                                            {showInfoTooltips.startTimes && (
                                                <div 
                                                    className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                                    style={{ 
                                                        width: '350px', 
                                                        top: '100%', 
                                                        right: '0', 
                                                        zIndex: 1000,
                                                        fontSize: '14px',
                                                        marginTop: '5px'
                                                    }}
                                                >
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <h6 className="mb-0">Start Times Guide</h6>
                                                        <button 
                                                            className="btn btn-sm btn-link p-0" 
                                                            onClick={() => toggleInfoTooltip('startTimes')}
                                                            style={{ fontSize: '16px', lineHeight: '1' }}
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                    <div className="small">
                                                        <p className="mb-2"><strong>Start Time Types:</strong></p>
                                                        <ul className="mb-2 ps-3">
                                                            <li><strong>Cold Start:</strong> App launch from completely closed state</li>
                                                            <li><strong>Warm Start:</strong> App launch when already in memory</li>
                                                        </ul>
                                                        <p className="mb-2"><strong>Metrics:</strong></p>
                                                        <ul className="mb-2 ps-3">
                                                            <li><strong>Total Time:</strong> Complete startup duration</li>
                                                            <li><strong>Wait Time:</strong> Time until app becomes responsive</li>
                                                        </ul>
                                                        <p className="mb-0"><strong>Performance Impact:</strong> Faster start times improve user experience. Cold starts should typically be under 2-3 seconds.</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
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
                                    <div className="card-header d-flex justify-content-between align-items-center">
                                        <h5 className="mb-0">Real-Time Data Comparison</h5>
                                        <div className="info-tooltip-container">
                                            <button 
                                                type="button" 
                                                className="btn btn-sm btn-info text-white" 
                                                style={{ 
                                                    padding: '2px 6px', 
                                                    fontSize: '12px', 
                                                    borderRadius: '50%', 
                                                    width: '20px', 
                                                    height: '20px', 
                                                    lineHeight: '12px',
                                                    border: 'none'
                                                }}
                                                onClick={() => toggleInfoTooltip('comparison')}
                                                title="Data comparison help"
                                            >
                                                i
                                            </button>
                                            
                                            {showInfoTooltips.comparison && (
                                                <div 
                                                    className="position-absolute bg-white border rounded p-3 shadow-lg" 
                                                    style={{ 
                                                        width: '350px', 
                                                        top: '100%', 
                                                        right: '0', 
                                                        zIndex: 1000,
                                                        fontSize: '14px',
                                                        marginTop: '5px'
                                                    }}
                                                >
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <h6 className="mb-0">Data Comparison Guide</h6>
                                                        <button 
                                                            className="btn btn-sm btn-link p-0" 
                                                            onClick={() => toggleInfoTooltip('comparison')}
                                                            style={{ fontSize: '16px', lineHeight: '1' }}
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                    <div className="small">
                                                        <p className="mb-2"><strong>Real-Time Comparison:</strong> Detailed side-by-side view of all metrics at each timestamp.</p>
                                                        <p className="mb-2"><strong>How to analyze:</strong></p>
                                                        <ul className="mb-2 ps-3">
                                                            <li>Compare metrics at similar timestamps</li>
                                                            <li>Look for patterns in resource usage</li>
                                                            <li>Identify when performance diverges</li>
                                                            <li>Correlate with app behavior changes</li>
                                                        </ul>
                                                        <p className="mb-0"><strong>Best practice:</strong> Focus on periods where both runs show similar app states for fair comparison.</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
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