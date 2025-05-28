import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import config from '../config'; // Add this import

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
import ConfigPanel from './ConfigPanel';
import { Tabs, Tab } from '@mui/material';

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

// Add this new component
const PerformanceMetrics = ({ runId }) => {
    const [metrics, setMetrics] = useState(null);
    const [activeTab, setActiveTab] = useState(0);
    const [loading, setLoading] = useState(true);
    const [showComparisonInfo, setShowComparisonInfo] = useState(false);

    useEffect(() => {
        const fetchMetrics = async () => {
            try {
                setLoading(true);
                const response = await axios.get(`${config.apiUrl}/api/performance-metrics/${runId}`);
                if (response.data.success) {
                    setMetrics(response.data.data);
                }
            } catch (error) {
                console.error('Error fetching performance metrics:', error);
            } finally {
                setLoading(false);
            }
        };

        if (runId) {
            fetchMetrics();
        }
    }, [runId]);

    // Close comparison info when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (showComparisonInfo && !event.target.closest('.position-relative')) {
                setShowComparisonInfo(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showComparisonInfo]);

    const renderMetricValue = (value, comparison) => {
        if (!value || !comparison) return null;

        const formattedDiff = Math.abs(comparison.percentageDiff).toFixed(2);
        const diffText = comparison.isImprovement ? 
            `${formattedDiff}% better than 99th percentile` :
            `${formattedDiff}% worse than 99th percentile`;

        return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>{value.toFixed(2)}</span>
                <span style={{ 
                    color: comparison.isImprovement ? 'green' : 'red',
                    fontSize: '0.9em'
                }}>
                    ({diffText})
                </span>
            </div>
        );
    };

    const renderMetricCard = (title, data) => {
        if (!data) return null;

        return (
            <div style={{ 
                padding: '16px',
                margin: '8px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                backgroundColor: '#fff'
            }}>
                <h4 style={{ margin: '0 0 16px 0' }}>{title}</h4>
                <div style={{ display: 'grid', gap: '8px' }}>
                    <div>
                        <strong>Average: </strong>
                        {renderMetricValue(data.avg, data.comparison.avg)}
                    </div>
                    <div>
                        <strong>Min: </strong>
                        {renderMetricValue(data.min, data.comparison.min)}
                    </div>
                    <div>
                        <strong>Max: </strong>
                        {renderMetricValue(data.max, data.comparison.max)}
                    </div>
                    <div>
                        <strong>99th Percentile: </strong>
                        {renderMetricValue(data.percentile99, data.comparison.percentile99)}
                    </div>
                </div>
            </div>
        );
    };

    if (loading) {
        return <div>Loading performance metrics...</div>;
    }

    if (!metrics) {
        return null;
    }

    const tabs = [
        { label: 'CPU & Memory', metrics: ['cpu', 'memory'] },
        { label: 'Frame Rate', metrics: ['frameRate'] },
        { label: 'Battery & Network', metrics: ['batteryTemp', 'networkRx', 'networkTx'] }
    ];

    return (
        <div style={{ marginTop: '20px' }}>
            <div style={{ 
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '16px'
            }}>
                <h3 style={{ margin: 0 }}>Performance Metrics</h3>
                <span style={{ 
                    fontSize: '0.9em',
                    color: '#666'
                }}>
                    (Compared with {metrics.comparisonInfo.numRunsCompared} previous runs)
                </span>
                <div className="position-relative">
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
                        onClick={() => setShowComparisonInfo(!showComparisonInfo)}
                        title="Show comparison details"
                    >
                        i
                    </button>
                    
                    {showComparisonInfo && (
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
                                <h6 className="mb-0">Comparison Data</h6>
                                <button 
                                    className="btn btn-sm btn-link p-0" 
                                    onClick={() => setShowComparisonInfo(false)}
                                    style={{ fontSize: '16px', lineHeight: '1' }}
                                >
                                    ×
                                </button>
                            </div>
                            <p className="mb-2 text-muted small">
                                Performance compared against {metrics.comparisonInfo.numRunsCompared} previous runs:
                            </p>
                            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                {metrics.comparisonInfo.comparedRunIds && metrics.comparisonInfo.comparedRunIds.length > 0 ? (
                                    <ul className="list-unstyled mb-0">
                                        {metrics.comparisonInfo.comparedRunIds.map((runId, index) => (
                                            <li key={index} className="mb-1 small">
                                                <span className="badge bg-secondary me-2">{index + 1}</span>
                                                <span className="font-monospace">{runId}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-muted small mb-0">No previous runs found for comparison</p>
                                )}
                            </div>
                            {metrics.comparisonInfo.numRunsCompared === 0 && (
                                <div className="alert alert-warning mt-2 mb-0 small">
                                    <i className="bi bi-exclamation-triangle me-1"></i>
                                    No previous runs available for comparison. Save runs permanently to build comparison history.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <Tabs 
                value={activeTab} 
                onChange={(e, newValue) => setActiveTab(newValue)}
                style={{ marginBottom: '16px' }}
            >
                {tabs.map((tab, index) => (
                    <Tab key={index} label={tab.label} />
                ))}
            </Tabs>

            <div>
                {tabs[activeTab].metrics.map(metricKey => (
                    renderMetricCard(
                        metricKey.charAt(0).toUpperCase() + metricKey.slice(1).replace(/([A-Z])/g, ' $1'),
                        metrics.metrics[metricKey]
                    )
                ))}
            </div>
        </div>
    );
};

function Dashboard() {
    const [data, setData] = useState([]);
    const [hoveredScreenshot, setHoveredScreenshot] = useState(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [directories, setDirectories] = useState([]); // List of directories
    const [selectedDirectory, setSelectedDirectory] = useState('dynamic_path'); // Selected directory
    const [isLoading, setIsLoading] = useState(false); // Loading state for AI summary
    const [aiSummary, setAISummary] = useState(''); // AI summary text
    const [showOverlay, setShowOverlay] = useState(false); // Overlay visibility
    const [monkeyStatus, setMonkeyStatus] = useState({ isRunning: false, pid: null });
    const [testStatus, setTestStatus] = useState({ isRunning: false, type: null, status: null });

    const [devices, setDevices] = useState([]);
    const [selectedDevice, setSelectedDevice] = useState('');
    const [appConfigs, setAppConfigs] = useState({});
    const [selectedApp, setSelectedApp] = useState('my11circle-prod');
    const [logFiles, setLogFiles] = useState([]);
    const [showLogsOverlay, setShowLogsOverlay] = useState(false);
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [directorySearchTerm, setDirectorySearchTerm] = useState('');
    const [testStatuses, setTestStatuses] = useState({});
    const [selectedRunStatus, setSelectedRunStatus] = useState(null);
    const [showCrashInfo, setShowCrashInfo] = useState(false);
    const [liveUpdating, setLiveUpdating] = useState(false); // Track if live updates are happening
    const [testDuration, setTestDuration] = useState(2); // Default test duration in minutes
    const [showConfigPanel, setShowConfigPanel] = useState(false); // Add this line for ConfigPanel visibility
    const [timeRemaining, setTimeRemaining] = useState(null); // Add state for countdown timer
    const [apkFiles, setApkFiles] = useState([]);
    const [selectedApk, setSelectedApk] = useState('');
    const [showApkModal, setShowApkModal] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [uploadSuccess, setUploadSuccess] = useState('');
    const [deletingApkId, setDeletingApkId] = useState(null);
    const [manualApkVersion, setManualApkVersion] = useState(''); // Add state for manual APK version
    const [rnBuild, setRnBuild] = useState(''); // Add state for RN Build
    const [showTestModal, setShowTestModal] = useState(false);
    const [showVersionModal, setShowVersionModal] = useState(false); // Add state for version input modal
    const [selectedTest, setSelectedTest] = useState('');
    const [availableTests, setAvailableTests] = useState([]);
    const [isLoadingTests, setIsLoadingTests] = useState(false);
    const [showLogContent, setShowLogContent] = useState(false);
    const [selectedLogContent, setSelectedLogContent] = useState('');
    const [selectedLogName, setSelectedLogName] = useState('');
    const [loadingLogContent, setLoadingLogContent] = useState(false);
    const [showDeviceInfo, setShowDeviceInfo] = useState(false);
    const [showAppInfo, setShowAppInfo] = useState(false);
    const [startTimes, setStartTimes] = useState(null);
    const [exceptions, setExceptions] = useState([]);
    const [hoveredException, setHoveredException] = useState(null);
    const [showOnlyNew, setShowOnlyNew] = useState(false);
    const [exceptionTypes, setExceptionTypes] = useState([]);
    const [showSavePermanentModal, setShowSavePermanentModal] = useState(false);
    const [permanentLabel, setPermanentLabel] = useState('');
    const [isPermanentRun, setIsPermanentRun] = useState(false);
    const [permanentRunData, setPermanentRunData] = useState(null);

    // Function to fetch directories and sort by newest first
    const fetchDirectories = async () => {
        try {
            const productName = localStorage.getItem('productName');
            const response = await axios.get(`${config.apiUrl}/api/directories`, {
                params: { product: productName }
            });
            // Sort directories by newest first based on runId timestamp
            const sortedDirectories = response.data.sort((a, b) => {
                // Extract timestamps from runId (format: monkey_run_MM-DD-YYYY--HH-mm-SS...)
                const getTimestamp = (runId) => {
                    const match = runId.match(/monkey_run_(\d{2}-\d{2}-\d{4}--\d{2}-\d{2}-\d{2})/);
                    if (match) {
                        // Convert to Date object for comparison
                        const [month, day, year, hour, minute, second] = match[1].split(/[-]+/);
                        return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`);
                    }
                    return new Date(0); // fallback for invalid format
                };

                const timeA = getTimestamp(a.runId);
                const timeB = getTimestamp(b.runId);
                return timeB - timeA; // Sort descending (newest first)
            });
            setDirectories(sortedDirectories);
        } catch (err) {
            console.error('Error fetching directories:', err);
        }
    };

    const fetchTestStatuses = async () => {
        try {
            const response = await axios.get(`${config.apiUrl}/api/test-statuses`);
            if (response.data.success) {
                // Convert array to object with runId as key for easy access
                const statusMap = {};
                response.data.testStatuses.forEach(status => {
                    statusMap[status.runId] = status;
                });
                setTestStatuses(statusMap);
                
                // Update selected run status if we have a selected directory
                if (selectedDirectory !== 'dynamic_path' && statusMap[selectedDirectory]) {
                    setSelectedRunStatus(statusMap[selectedDirectory]);
                }
            } else {
                console.error('Failed to fetch test statuses');
            }
        } catch (error) {
            console.error('Error fetching test statuses:', error);
        }
    };
    
    // Add a useEffect to fetch test statuses when the component mounts
    useEffect(() => {
        fetchTestStatuses();
        
        // Poll for test statuses every 5 seconds
        const intervalId = setInterval(fetchTestStatuses, 1000);
        return () => clearInterval(intervalId);
    }, []);

    // Function to check monkey status
    const checkMonkeyStatus = async () => {
        try {
            const response = await axios.get(`${config.apiUrl}/api/monkey/status`);
            console.log('Monkey status:', response.data);
            
            // Set both statuses from the response
            setMonkeyStatus({
                isRunning: response.data.monkeyStatus?.isRunning || false,
                pid: response.data.pid,
                timeout: response.data.timeout,
                runId: response.data.runId,
                ...response.data.monkeyStatus
            });
            
            setTestStatus(response.data.testStatus || { isRunning: false, type: null, status: null });

            // Initialize timer if monkey is running and we have a timeout
            if (response.data.monkeyStatus?.isRunning && response.data.timeout && timeRemaining === null) {
                // Check if we have a startTime to calculate remaining time
                if (response.data.monkeyStatus?.startTime) {
                    const startTime = new Date(response.data.monkeyStatus.startTime);
                    const currentTime = new Date();
                    const elapsedSeconds = Math.floor((currentTime - startTime) / 1000);
                    const totalSeconds = response.data.timeout * 60;
                    const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
                    setTimeRemaining(remainingSeconds);
                } else {
                    // If no startTime, use the full duration
                    setTimeRemaining(response.data.timeout * 60);
                }
            }
            
            console.log('Test status:', testStatus);
            // If monkey is running, always select the most recent directory
            if (response.data.monkeyStatus?.isRunning) {
                // Make sure we have directories
                if (directories.length > 0) {
                    // The first directory is the most recent since we're sorting by newest first
                    const latestDirectory = directories[0];
                    
                    // Only update if not already selected to avoid unnecessary re-renders
                    if (selectedDirectory !== latestDirectory.runId) {
                        console.log(`Auto-selecting latest directory: ${latestDirectory.runId}`);
                        setSelectedDirectory(latestDirectory.runId);
                    }
                } else {
                    // If no directories yet, refresh directory list
                    console.log('No directories found. Refreshing directory list...');
                    fetchDirectories();
                }
            }
        } catch (error) {
            console.error('Failed to get monkey status:', error);
        }
    };

    // Function to fetch data for the selected directory
    const fetchData = async (runDirectory) => {
        try {
            console.log('Fetching data for runDirectory:', runDirectory);
            // Get product name from localStorage
            const productName = localStorage.getItem('productName');
            
            const response = await axios.get(`${config.apiUrl}/api/runs`, {
                params: { 
                    runId: runDirectory,
                    product: productName.toLowerCase() // Add product to query params
                },
            });
            console.log('Dashboard logs: Fetched data:', response.data);
            
            // Sort data by timestamp in ascending order (oldest to newest)
            const sortedData = response.data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            setData(sortedData);

            // Trigger performance metrics calculation
            try {
                await axios.post(`${config.apiUrl}/api/performance-metrics/calculate/${runDirectory}`);
        } catch (error) {
                console.error('Error calculating performance metrics:', error);
                // Don't fail the data fetch if metrics calculation fails
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    // Function to reset app selections and force product match
    const resetAppSelections = (forcedProduct) => {
        // Clear all app selection related localStorage values
        localStorage.removeItem('lastSelectedApp');
        localStorage.removeItem('lastSelectedApp_my11circle');
        localStorage.removeItem('lastSelectedApp_rummycircle');
        
        if (forcedProduct) {
            // Find apps matching the current product
            const productSpecificApps = Object.keys(appConfigs).filter(app => 
                app.toLowerCase().startsWith(forcedProduct.toLowerCase())
            );
            
            if (productSpecificApps.length > 0) {
                console.log(`Forcing app selection to match product: ${forcedProduct}`);
                setSelectedApp(productSpecificApps[0]);
                return true;
            }
        }
        return false;
    };

    useEffect(() => {
        console.log('Dashboard initialized with:', {
            selectedApp,
            productName: localStorage.getItem('productName'),
            storedApp: localStorage.getItem('lastSelectedApp'),
            storedAppRummy: localStorage.getItem('lastSelectedApp_rummycircle'),
            storedAppMy11: localStorage.getItem('lastSelectedApp_my11circle')
        });
        
        // Reset app selections on component mount
        resetAppSelections();
        
        console.log('selectedDirectory', selectedDirectory);
        // Initial fetch when directory is selected
        if (selectedDirectory !== 'dynamic_path') {
            fetchData(selectedDirectory);
        }else{
            console.log('No directory selected');
        }

        fetchDirectories();
        
        // Fetch app configs once on mount
        const fetchAppConfigs = async () => {
            try {
                console.log('Fetching app configs from', `${config.apiUrl}/api/config/apps`);
                // The product filter will be applied on the server side based on the instance
                const response = await axios.get(`${config.apiUrl}/api/config/apps`);
                if (response.data.success) {
                    console.log('Received app configs:', response.data.configs);
                    setAppConfigs(response.data.configs);
                    
                    // Only set the app if none is selected yet
                    const appNames = Object.keys(response.data.configs);
                    if (appNames.length === 1 && !selectedApp) {
                        setSelectedApp(appNames[0]);
                    } else if (appNames.length > 0 && !selectedApp) {
                        // Only select first app if no app is currently selected
                        setSelectedApp(appNames[0]);
                    }
                    // Do not reset selection if the user has already selected an app
                }
            } catch (error) {
                console.error('Failed to fetch app configs:', error);
            }
        };

        const fetchDevices = async () => {
            try {
                console.log('Fetching devices from', `${config.apiUrl}/api/monkey/devices`);
                // The product filter will be applied on the server side based on the instance
                const response = await axios.get(`${config.apiUrl}/api/monkey/devices`);
                if (response.data.success) {
                    console.log('Received devices:', response.data.devices);
                    setDevices(response.data.devices);
                    
                    // If the server returns a product name, update the document title
                    if (response.data.product) {
                        const productName = response.data.product;
                        document.title = `${productName} - Smart Monkey`;
                        
                        // Also set the instance name in localStorage for other components
                        localStorage.setItem('productName', productName);
                        console.log(`Product from server: ${productName}`);
                        
                        // Find product-specific apps
                        const productSpecificApps = Object.keys(appConfigs).filter(app => 
                            app.toLowerCase().startsWith(productName.toLowerCase())
                        );
                        
                        console.log(`Apps matching product ${productName}:`, productSpecificApps);
                        console.log('Current selectedApp:', selectedApp);
                        
                        // ALWAYS reset app selection to match product
                        if (productSpecificApps.length > 0) {
                            const newApp = productSpecificApps[0];
                            
                            // Only update if different to avoid re-renders
                            if (selectedApp !== newApp) {
                                console.log(`Forcing app selection to: ${newApp} for product: ${productName}`);
                                setSelectedApp(newApp);
                                
                                // Store in product-specific localStorage
                                localStorage.setItem(`lastSelectedApp_${productName}`, newApp);
                                
                                // Remove conflicting localStorage entries
                                if (productName === 'rummycircle') {
                                    localStorage.removeItem('lastSelectedApp_my11circle');
                                } else if (productName === 'my11circle') {
                                    localStorage.removeItem('lastSelectedApp_rummycircle');
                                }
                            }
                        }
                    }
                    
                    // If there's only one device, select it automatically
                    if (response.data.devices.length === 1 && !selectedDevice) {
                        setSelectedDevice(response.data.devices[0]);
                    } else if (response.data.devices.length > 0 && !selectedDevice) {
                        // Only select first device if no device is currently selected
                        setSelectedDevice(response.data.devices[0]);
                    }
                    // Do not reset selection if the user has already selected a device
                }
            } catch (error) {
                console.error('Failed to fetch devices:', error);
            }
        };

        // Call them immediately
        fetchAppConfigs();
        fetchDevices();
        
        // Set up polling for app configs and devices
        const appConfigInterval = setInterval(fetchAppConfigs, 5000); // Poll every 5 seconds
        const devicesInterval = setInterval(fetchDevices, 5000);
        
        // Clean up intervals on unmount
        return () => {
            clearInterval(appConfigInterval);
            clearInterval(devicesInterval);
        };
    }, []); // Empty dependency array - run only on mount

    // Set up continuous data refresh for the active test
    useEffect(() => {
        let intervalId = null;
        
        // If monkey is running and we have directories, start polling for data updates
        if (monkeyStatus.isRunning && directories.length > 0) {
            // Use the most recent directory for data polling
            const latestDirectory = directories[0];
            
            console.log(`Setting up data polling for latest directory: ${latestDirectory.runId}`);
            setLiveUpdating(true); // Set live updating flag
            
            // Poll for data every 2 seconds
            intervalId = setInterval(() => {
                fetchData(latestDirectory.runId);
            }, 2000);
        } else {
            setLiveUpdating(false); // Clear live updating flag when not running
        }
        
        // Clean up the interval when component unmounts or monkeyStatus changes
        return () => {
            if (intervalId) {
                clearInterval(intervalId);
            }
            setLiveUpdating(false); // Clear flag when unmounting
        };
    }, [monkeyStatus.isRunning, directories]);

    // Set up periodic directory refresh when a test is running
    useEffect(() => {
        let refreshIntervalId = null;
        
        // When monkey is running, periodically refresh the directory list
        if (monkeyStatus.isRunning) {
            console.log('Setting up periodic directory refresh');
            
            // Refresh directory list every 5 seconds
            refreshIntervalId = setInterval(() => {
                console.log('Auto-refreshing directory list...');
                fetchDirectories();
            }, 5000);
        }
        
        // Clean up the interval when component unmounts or monkey status changes
        return () => {
            if (refreshIntervalId) {
                clearInterval(refreshIntervalId);
            }
        };
    }, [monkeyStatus.isRunning]);

    const handleAISummary = async () => {
        setIsLoading(true);
        setAISummary(''); // Clear previous summary
        try {
            const response = await axios.get(`${config.apiUrl}/api/ai-summary`, {
                params: { runId: selectedDirectory }, // Pass runId in the request
            });
            if (response.data.success) {
                setAISummary(response.data.summary); // Set the AI summary text
                setShowOverlay(true); // Show the overlay
            } else {
                setAISummary('Failed to generate AI summary. Check the console for details.');
            }
        } catch (error) {
            console.error('Error generating AI summary:', error);
            setAISummary('Failed to generate AI summary. Check the console for details.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCloseOverlay = () => {
        setShowOverlay(false);
    };

    const handleCloseLogsOverlay = () => {
        setShowLogsOverlay(false);
    };

    // Add a function to format directory display name
    const formatDirectoryDisplay = (directory) => {
        let displayName = directory.runId;
        if (directory.isPermanent && directory.permanentInfo) {
            displayName += ` 📌 ${directory.permanentInfo.label}`;
        }
        if (testStatuses[directory.runId]) {
            displayName += ` [${testStatuses[directory.runId].status}]`;
        }
        if (directories.indexOf(directory) === 0 && monkeyStatus.isRunning) {
            displayName += ' [ACTIVE]';
        }
        return displayName;
    };

    // Update the directory selection handler
    const handleDirectoryChange = (event) => {
        const selectedDir = directories.find(dir => dir.runId === event.target.value);
        if (selectedDir) {
            setSelectedDirectory(selectedDir.runId);
            fetchData(selectedDir.runId);
            fetchLogFiles();
            
            // Update selected run status if available
            if (testStatuses[selectedDir.runId]) {
                setSelectedRunStatus(testStatuses[selectedDir.runId]);
            }
        }
    };

    // Function to fetch log files
    const fetchLogFiles = async () => {
        if (selectedDirectory === 'dynamic_path') return;
        
        setLoadingLogs(true);
        try {
            // Fetch regular log files
            const response = await axios.get(`${config.apiUrl}/api/logs/${selectedDirectory}`);
            let logFilesList = [];
            
            if (response.data.success) {
                console.log('Fetched log files:', response.data.logFiles);
                logFilesList = response.data.logFiles;
                
                // Test timestamp parsing for each file
                if (logFilesList.length > 0) {
                    console.log('Sample timestamp parsing:');
                    logFilesList.forEach(file => {
                        console.log(`File: ${file.name}`);
                        console.log(`Parsed as: ${formatLogFilenameToIST(file.name)}`);
                        console.log(`Display as: ${formatLogFileDisplay(file)}`);
                        console.log('---');
                    });
                }
            } else {
                console.error('Failed to fetch log files:', response.data.error);
            }
            
            // Check if there's a recording for this run
            if (testStatuses[selectedDirectory]) {
                const recordingPath = testStatuses[selectedDirectory].recordingPath || 
                                     (testStatuses[selectedDirectory].crashInfo && 
                                      testStatuses[selectedDirectory].crashInfo.recordingPath);
                
                if (recordingPath) {
                    // Add recording to the list of files
                    logFilesList.push({
                        name: 'Screen Recording (MP4)',
                        path: `${selectedDirectory}/screen_recording.mp4`,
                        size: 0, // Size unknown
                        isRecording: true
                    });
                    console.log('Added recording to log files list');
                }
            }
            
            setLogFiles(logFilesList);
            setShowLogsOverlay(true);
        } catch (error) {
            console.error('Error fetching log files:', error);
        } finally {
            setLoadingLogs(false);
        }
    };

    // Function to download a log file
    const downloadLogFile = (logPath, isRecording = false) => {
        if (isRecording) {
            const [runId, filename] = logPath.split('/');
            window.open(`${config.apiUrl}/api/recordings/${encodeURIComponent(runId)}/${encodeURIComponent(filename)}`, '_blank');
        } else {
            window.open(`${config.apiUrl}/api/logs/download/${logPath}`, '_blank');
        }
    };

    // Function to view log file content
    const viewLogFile = async (logPath, logName) => {
        setLoadingLogContent(true);
        setSelectedLogName(logName);
        try {
            // Parse the path to extract runId and filename - logPath is in format "runId/filename.txt"
            const response = await axios.get(`${config.apiUrl}/api/logs/view/${logPath}`);
            if (response.data.success) {
                setSelectedLogContent(response.data.content);
                setShowLogContent(true);
            } else {
                alert('Failed to load log content: ' + (response.data.error || 'Unknown error'));
                setSelectedLogContent('Error loading log content');
            }
        } catch (error) {
            console.error('Error viewing log file:', error);
            setSelectedLogContent(`Error loading log: ${error.message}`);
        } finally {
            setLoadingLogContent(false);
        }
    };

    // Function to close log content overlay
    const handleCloseLogContent = () => {
        setShowLogContent(false);
        setSelectedLogContent('');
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

    // Main chart: CPU, Memory, Frame Rate
    const mainChartData = {
        labels: data.map((item) => getISTTimeForChart(item.timestamp)),
        datasets: [
            {
                label: 'CPU Usage',
                data: data.map((item) => parseFloat(item.cpu)),
                borderColor: 'rgba(75, 192, 192, 1)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)',
                fill: true,
                tension: 0.4,
            },
            {
                label: 'Memory Usage (MB)',
                data: data.map((item) => parseFloat(item.memory)),
                borderColor: 'rgba(255, 99, 132, 1)',
                backgroundColor: 'rgba(255, 99, 132, 0.2)',
                fill: true,
                tension: 0.4,
            },
            {
                label: 'Frame Rate (FPS)',
                data: data.map((item) => parseFloat(item.frameRate)),
                borderColor: 'rgba(54, 162, 235, 1)',
                backgroundColor: 'rgba(54, 162, 235, 0.2)',
                fill: true,
                tension: 0.4,
            },
        ],
    };

    const batteryChartData = {
        labels: data.map((item) => getISTTimeForChart(item.timestamp)),
        datasets: [
            {
                label: 'Battery Level (%)',
                data: data.map((item) => item.batteryLevel !== 'N/A' ? parseFloat(item.batteryLevel) : null),
                borderColor: 'rgba(255, 205, 86, 1)',
                backgroundColor: 'rgba(255, 205, 86, 0.2)',
                fill: true,
                tension: 0.4,
            },
            {
                label: 'Battery Temp (°C)',
                data: data.map((item) => item.batteryTemp !== 'N/A' ? parseFloat(item.batteryTemp) : null),
                borderColor: 'rgba(255, 159, 64, 1)',
                backgroundColor: 'rgba(255, 159, 64, 0.2)',
                fill: true,
                tension: 0.4,
            },
        ],
    };

    const networkChartData = {
        labels: data.map((item) => getISTTimeForChart(item.timestamp)),
        datasets: [
            {
                label: 'Network Rx (KB)',
                data: data.map((item) => {
                    if (item.networkRx && item.networkRx !== 'N/A') {
                        const val = parseFloat(item.networkRx.toString().replace(' KB', ''));
                        return isNaN(val) ? null : val;
                    }
                    return null;
                }),
                borderColor: 'rgba(153, 102, 255, 1)',
                backgroundColor: 'rgba(153, 102, 255, 0.2)',
                fill: true,
                tension: 0.4,
            },
            {
                label: 'Network Tx (KB)',
                data: data.map((item) => {
                    if (item.networkTx && item.networkTx !== 'N/A') {
                        const val = parseFloat(item.networkTx.toString().replace(' KB', ''));
                        return isNaN(val) ? null : val;
                    }
                    return null;
                }),
                borderColor: 'rgba(201, 203, 207, 1)',
                backgroundColor: 'rgba(201, 203, 207, 0.2)',
                fill: true,
                tension: 0.4,
            },
        ],
    };

    const handleChartHover = (event, chartElements, chart) => {
        if (chart && chart.tooltip && chart.tooltip.dataPoints && chart.tooltip.dataPoints.length > 0) {
            const index = chart.tooltip.dataPoints[0].dataIndex;
            let screenshotPath = data[index]?.screenshotPath;
            if (screenshotPath) {
                screenshotPath = screenshotPath.replace('dynamic_path', selectedDirectory);
                setHoveredScreenshot(screenshotPath);
                // Update mouse position
                const rect = event.native.target.getBoundingClientRect();
                setMousePos({
                    x: event.native.clientX - rect.left,
                    y: event.native.clientY - rect.top
                });
            } else {
                setHoveredScreenshot(null);
            }
        } else {
            setHoveredScreenshot(null);
        }
    };

    const mainChartOptions = {
        responsive: true,
        plugins: {
            legend: { display: true },
            tooltip: {
                mode: 'index',
                intersect: false,
                callbacks: {
                    label: (tooltipItem) => {
                        const index = tooltipItem.dataIndex;
                        let screenshotPath = data[index]?.screenshotPath;
                        if (screenshotPath) {
                            screenshotPath = screenshotPath.replace('dynamic_path', selectedDirectory);
                        }
                        setHoveredScreenshot(screenshotPath);
                        return `${tooltipItem.dataset.label}: ${tooltipItem.raw}`;
                    },
                },
            },
        },
        scales: {
            x: { title: { display: true, text: 'Time' } },
            y: { title: { display: true, text: 'Usage' } },
        },
        interaction: { mode: 'index', intersect: false },
        onHover: handleChartHover,
    };

    const batteryChartOptions = {
        responsive: true,
        plugins: {
            legend: { display: true },
            tooltip: { mode: 'index', intersect: false },
        },
        scales: {
            x: { title: { display: true, text: 'Time' } },
            y: { title: { display: true, text: 'Battery' } },
        },
        interaction: { mode: 'index', intersect: false },
    };

    const networkChartOptions = {
        responsive: true,
        plugins: {
            legend: { display: true },
            tooltip: { mode: 'index', intersect: false },
        },
        scales: {
            x: { title: { display: true, text: 'Time' } },
            y: { title: { display: true, text: 'Network (KB)' } },
        },
        interaction: { mode: 'index', intersect: false },
    };

    // Function to fetch available test methods
    const fetchTestMethods = async () => {
        setIsLoadingTests(true);
        try {
            const response = await axios.get(`${config.apiUrl}/api/tests/list`);
            if (response.data.success) {
                setAvailableTests(response.data.tests);
                // Auto-select first test if available
                if (response.data.tests.length > 0) {
                    setSelectedTest(response.data.tests[0].id);
                }
            } else {
                console.error('Failed to fetch test methods:', response.data.error);
            }
        } catch (error) {
            console.error('Error fetching test methods:', error);
        } finally {
            setIsLoadingTests(false);
        }
    };

    // Function to open test selection modal
    const openTestModal = () => {
        setShowTestModal(true);
        setUploadSuccess(''); // Clear any lingering success messages
        setUploadError(''); // Also clear error messages
        fetchTestMethods();
        fetchApkFiles(); // Also fetch APK files when opening the modal
    };

    // Function to close test selection modal
    const closeTestModal = () => {
        setShowTestModal(false);
        setUploadSuccess(''); // Clear success message when closing modal
    };

    // Modified version of startMonkey to show options
    const handleStartButtonClick = () => {
        if (!selectedDevice) {
            alert('Please select a device first');
            return;
        }
        setShowVersionModal(true);
    };

    // Function to generate runId in the same format as the backend
    const generateRunId = () => {
        const now = new Date();
        const humanReadableTimestamp = now.toLocaleString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).replace(/[/, ]/g, '-').replace(/:/g, '-');
        
        // Fix for midnight showing as 24:XX instead of 00:XX
        const correctedTimestamp = humanReadableTimestamp.replace(/^(\d{2}-\d{2}-\d{4}-)24-/, '$100-');
        
        const apkName = manualApkVersion || 'No-APK';
        
        // Use the same format as backend
        return `monkey_run_${correctedTimestamp}_${selectedDevice}_${selectedApp}_${apkName}`;
    };

    // Function to start monkey on already installed app
    const startMonkeyOnInstalledApp = async () => {
        setShowVersionModal(false);
        
        // Check if a package name is available
        const packageName = appConfigs[selectedApp]?.packageName;
        if (!packageName) {
            alert('No package name found for selected app. Please check app configuration.');
            return;
        }
        
        // Confirm with user
        if (!window.confirm(`Are you sure you want to run Monkey on the already installed app with package '${packageName}' (Version: ${manualApkVersion || 'Not specified'})? Make sure the app is already installed on the device.`)) {
            return;
        }
        
        // Reset the selected run status when starting a new test
        setSelectedRunStatus(null);
        
        // Reset monkey and test status states
        setMonkeyStatus({ isRunning: false, pid: null });
        setTestStatus({ isRunning: false, type: null, status: null });
        
        // Clear test statuses to prevent old status from showing
        setTestStatuses({});
        
        // Generate runId for this test
        const runId = generateRunId();
        console.log(`Generated runId for test: ${runId}`);
        
        try {
            // if return 400 ,show aleart   
            const response = await axios.post(`${config.apiUrl}/api/monkey/start`, {
                app: selectedApp,
                timeout: testDuration,
                deviceId: selectedDevice,
                runId: runId, // Pass the frontend-generated runId
                runTest: false,
                testData: {
                    apkPath: manualApkVersion || 'No version specified', // Pass the manual APK version
                    ...(rnBuild && rnBuild.trim() ? { rnBuild: rnBuild.trim() } : {}) // Only include rnBuild if it's not empty
                }
            });
            
            if (response.data.success) {
                await checkMonkeyStatus();
                if (monkeyStatus.runId && !directories.includes(monkeyStatus.runId)) {
                    setTimeout(fetchDirectories, 3000);
                }
            }

        } catch (error) {
            console.error('Failed to start monkey on installed app:', error);
            alert(`App '${selectedApp.toUpperCase()}' is not installed on the device, Please install the app first !!`);
        }
        
        // Reset manual version and RN build after starting
        setManualApkVersion('');
        setRnBuild('');
    };

    // Function to start monkey with test
    const startMonkeyWithTest = async () => {
        // Close the test modal
        closeTestModal(); // This will also clear the upload success message
        
        // Reset the selected run status when starting a new test
        setSelectedRunStatus(null);
        
        // Reset monkey and test status states
        setMonkeyStatus({ isRunning: false, pid: null });
        setTestStatus({ isRunning: false, type: null, status: null });
        
        // Clear test statuses to prevent old status from showing
        setTestStatuses({});
        
        // Generate runId for this test
        const apkName = apkFiles.find(apk => apk.id === selectedApk)?.name || 'No-APK';
        const customRunId = `monkey_run_${new Date().toISOString().replace(/[:.]/g, '-')}_${selectedDevice}_${selectedApp}_${apkName}`;
        console.log(`Generated runId for test with APK: ${customRunId}`);
        
        try {
            let testData = {
                testId: selectedTest,
                apkId: selectedApk, // Pass the selected APK ID
                apkPath: apkFiles.find(apk => apk.id === selectedApk)?.name,
                ...(rnBuild && rnBuild.trim() ? { rnBuild: rnBuild.trim() } : {}) // Only include rnBuild if it's not empty
            };
            
            const response = await axios.post(`${config.apiUrl}/api/monkey/start`, {
                app: selectedApp,
                timeout: testDuration,
                deviceId: selectedDevice,
                runId: customRunId, // Pass the frontend-generated runId
                runTest: true, // Always run test
                testData
            });
            
            if (response.data.success) {
                await checkMonkeyStatus();
                if (monkeyStatus.runId && !directories.includes(monkeyStatus.runId)) {
                    setTimeout(fetchDirectories, 3000);
                }
            }
        } catch (error) {
            console.error('Failed to start monkey:', error);
        }
    };

    // Function to stop the monkey
    const stopMonkey = async () => {
        try {
            const response = await axios.post(`${config.apiUrl}/api/monkey/stop`);
            if (response.data.success) {
                await checkMonkeyStatus(); // Update status after stopping
            }
        } catch (error) {
            console.error('Failed to stop monkey:', error);
        }
    };

    // Add this to your useEffect to periodically check status
    useEffect(() => {
        const statusInterval = setInterval(checkMonkeyStatus, 5000); // Check every 5 seconds
        return () => clearInterval(statusInterval);
    }, []);

    // Filter directories based on search term
    const filteredDirectories = useMemo(() => {
        return directories.filter(dir => 
            dir.runId.toLowerCase().includes(directorySearchTerm.toLowerCase()) ||
            (dir.isPermanent && dir.permanentInfo?.label.toLowerCase().includes(directorySearchTerm.toLowerCase()))
        );
    }, [directories, directorySearchTerm]);

   
    
    // Update selected run status when directory changes
    useEffect(() => {
        if (selectedDirectory !== 'dynamic_path' && testStatuses[selectedDirectory]) {
            setSelectedRunStatus(testStatuses[selectedDirectory]);
            
            // No longer needed, but kept for reference
            // const recordingPath = testStatuses[selectedDirectory].recordingPath || 
            //                      (testStatuses[selectedDirectory].crashInfo && 
            //                       testStatuses[selectedDirectory].crashInfo.recordingPath);
            
            // Remove all recordingUrl-related code
        } else {
            setSelectedRunStatus(null);
            // Remove the line setting recordingUrl to null
        }
    }, [selectedDirectory, testStatuses]);

    // Helper function to get a status icon
    const getStatusIcon = (status) => {
        switch (status) {
            case 'RUNNING':
                return '⏳';
            case 'PASSED':
                return '✅';
            case 'FAILED':
                return '❌';
            case 'ABORTED':
                return '⚠️';
            default:
                return '🫤';
        }
    };

    // Helper function to get a status badge
    const getStatusBadge = (status) => {
        if (!status) return null;
        
        let badgeClass = '';
        let icon = '';
        
        switch (status) {
            case 'RUNNING':
            case 'MONKEY_RUNNING':
            case 'MONKEY_STARTING':
                badgeClass = 'bg-info text-white';
                icon = '⏳';
                break;
            case 'CODE_COVERAGE_ANALYZING':
                badgeClass = 'bg-info text-white';
                icon = '🔍';
                break;
            case 'CODE_COVERAGE_COMPLETED':
                badgeClass = 'bg-success text-white';
                icon = '📊';
                break;
            case 'CODE_COVERAGE_FAILED':
                badgeClass = 'bg-warning text-dark';
                icon = '⚠️';
                break;
            case 'PASSED':
            case 'MONKEY_COMPLETED':
                badgeClass = 'bg-success text-white';
                icon = '✅';
                break;
            case 'FAILED':
            case 'MONKEY_FAILED':
            case 'MONKEY_CRASHED':
                badgeClass = 'bg-danger text-white';
                icon = '❌';
                break;
            case 'ABORTED':
            case 'MONKEY_STOPPED':
            case 'MONKEY_STOPPING':
                badgeClass = 'bg-warning text-dark';
                icon = '⚠️';
                break;
            default:
                badgeClass = 'bg-secondary text-white';
                icon = '🫤';
        }
        
        return <span className={`badge ${badgeClass}`}>{icon} {status}</span>;
    };
    
    // Function to view crash details
    const viewCrashDetails = () => {
        if (selectedRunStatus && selectedRunStatus.status === 'FAILED' && selectedRunStatus.crashInfo) {
            setShowCrashInfo(true);
        }
    };
    
    // Function to close crash details overlay
    const handleCloseCrashOverlay = () => {
        setShowCrashInfo(false);
    };

    // Function to extract and format timestamp from log filename to IST
    const formatLogFilenameToIST = (filename) => {
        try {
            // First check if this is a standard format log file
            if (!filename.includes('T') || !filename.endsWith('.txt')) {
                return filename; // Not a timestamp format we recognize
            }
            
            // Extract timestamp from filename patterns like: 
            // monkey_log_2025-05-04T06-25-02-879Z.txt or 
            // log_2025-05-04T06-25-02.txt
            const parts = filename.split('_');
            // Get the part that contains the timestamp (usually the last part before .txt)
            let timestampPart = '';
            for (const part of parts) {
                if (part.includes('T') && part.includes('-')) {
                    timestampPart = part;
                    break;
                }
            }
            
            if (!timestampPart) {
                return filename; // No timestamp found
            }
            
            // Clean up the timestamp (remove .txt and any Z suffix)
            timestampPart = timestampPart.replace('.txt', '').replace('Z', '');
            
            // Parse the ISO-like format with dashes instead of colons
            const [datePart, timePart] = timestampPart.split('T');
            if (!datePart || !timePart) {
                return filename; // Invalid format
            }
            
            const [year, month, day] = datePart.split('-').map(num => parseInt(num, 10));
            // Time parts might have dashes instead of colons
            const [hour, minute, secondPart] = timePart.split('-').map(num => parseInt(num, 10));
            
            // The seconds part might include milliseconds
            let second = secondPart;
            let millisecond = 0;
            if (String(secondPart).length > 2) {
                // Extract actual seconds from the combined seconds+milliseconds
                const secondStr = String(secondPart);
                second = parseInt(secondStr.substring(0, 2), 10);
                millisecond = parseInt(secondStr.substring(2), 10);
            }
            
            // Create a date object (months are 0-indexed in JS)
            const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond));
            
            if (isNaN(date.getTime())) {
                console.log('Invalid date from parts:', { year, month, day, hour, minute, second, millisecond });
                return filename; // Invalid date
            }
            
            // Format to IST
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
            
            return date.toLocaleString('en-IN', options);
        } catch (err) {
            console.error('Error parsing filename:', filename, err);
            return filename; // Return original filename if parsing fails
        }
    };

    // Function to format log file display in the UI
    const formatLogFileDisplay = (file) => {
        try {
            // Special handling for recordings
            if (file.isRecording) {
                return 'Screen Recording';
            }
            
            // Format timestamp for display
            const istTimestamp = formatLogFilenameToIST(file.name);
            
            // If the timestamp conversion was successful (not the same as original)
            if (istTimestamp !== file.name) {
                // Just show the IST timestamp for cleaner UI
                return istTimestamp;
            }
            
            // For files where timestamp extraction failed, show a friendly name
            // Extract log type from filename if possible
            if (file.name.startsWith('monkey_log_')) {
                return 'Monkey Log';
            } else if (file.name.startsWith('crash_log_')) {
                return 'Crash Log';
            } else if (file.name.startsWith('system_log_')) {
                return 'System Log';
            }
            
            // Return original as fallback
            return file.name;
        } catch (err) {
            console.error('Error formatting log file display:', err);
            return file.name;
        }
    };

    // Add this function to toggle the config panel visibility
    const toggleConfigPanel = () => {
        if (!showConfigPanel) {
            // Get the current product context
            const productName = localStorage.getItem('productName');
            
            // When opening the panel, store the currently selected app with product context
            console.log('Opening config panel with app:', selectedApp, 'for product:', productName);
            
            // For safety, enforce product matching when opening the config panel
            const productSpecificApps = Object.keys(appConfigs).filter(app => 
                app.toLowerCase().startsWith(productName?.toLowerCase() || "")
            );
            
            if (productName && productSpecificApps.length > 0 && 
                !selectedApp?.toLowerCase().startsWith(productName.toLowerCase())) {
                console.log(`⚠️ WARNING: Selected app ${selectedApp} doesn't match product ${productName}`);
                console.log(`Forcing selection to product-specific app: ${productSpecificApps[0]}`);
                setSelectedApp(productSpecificApps[0]);
            }
            
            // Clear ALL conflicting settings
            if (productName === 'rummycircle') {
                localStorage.removeItem('lastSelectedApp_my11circle');
            } else if (productName === 'my11circle') {
                localStorage.removeItem('lastSelectedApp_rummycircle');
            }
            
            if (productName) {
                // Store app selection per product
                localStorage.setItem(`lastSelectedApp_${productName}`, selectedApp);
                console.log(`Storing app selection for ${productName}:`, selectedApp);
            }
            
            // Update generic one for backward compatibility
            localStorage.setItem('lastSelectedApp', selectedApp);
        }
        setShowConfigPanel(!showConfigPanel);
    };

    // Function to fetch available APK files
    const fetchApkFiles = async () => {
        try {
            const response = await axios.get(`${config.apiUrl}/api/apk/list`);
            if (response.data.success) {
                setApkFiles(response.data.apkFiles);
                // Select the first APK if none is selected
                if (response.data.apkFiles.length > 0 && !selectedApk) {
                    setSelectedApk(response.data.apkFiles[0].id);
                }
            } else {
                console.error('Failed to fetch APK files:', response.data.error);
            }
        } catch (error) {
            console.error('Error fetching APK files:', error);
        }
    };

    // Function to handle APK file upload
    const handleApkUpload = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        // Validate file type
        if (!file.name.endsWith('.apk')) {
            setUploadError('Only APK files are allowed');
            setUploadSuccess('');
            return;
        }

        setIsUploading(true);
        setUploadError('');
        setUploadSuccess('');
        setUploadProgress(0);

        const formData = new FormData();
        formData.append('apk', file);

        try {
            const response = await axios.post(
                `${config.apiUrl}/api/apk/upload`,
                formData,
                {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    },
                    onUploadProgress: (progressEvent) => {
                        const percentCompleted = Math.round(
                            (progressEvent.loaded * 100) / progressEvent.total
                        );
                        setUploadProgress(percentCompleted);
                    }
                }
            );

            if (response.data.success) {
                // Refresh APK list after successful upload
                fetchApkFiles();
                setSelectedApk(response.data.apkId);
                setUploadError('');
                setUploadSuccess('APK uploaded successfully!');
            } else {
                setUploadError(response.data.error || 'Upload failed');
                setUploadSuccess('');
            }
        } catch (error) {
            console.error('Error uploading APK:', error);
            setUploadError('Failed to upload APK. Please try again.');
            setUploadSuccess('');
        } finally {
            setIsUploading(false);
        }
    };

    // Function to toggle APK modal
    const toggleApkModal = () => {
        setShowApkModal(!showApkModal);
        if (!showApkModal) {
            fetchApkFiles(); // Fetch APK files when opening the modal
        }
    };

    // Add APK files fetch when component mounts
    useEffect(() => {
        fetchApkFiles();
    }, []);

    // Function to handle APK deletion with confirmation
    const handleDeleteApk = async (apkId, apkName, e) => {
        // Stop event propagation to prevent selecting the APK when clicking delete
        e.stopPropagation();
        
        // Show confirmation dialog
        if (!window.confirm(`Are you sure you want to delete "${apkName}"?`)) {
            return; // User cancelled the deletion
        }
        
        // Set the deleting state to show loading indicator
        setDeletingApkId(apkId);
        
        try {
            const response = await axios.delete(`${config.apiUrl}/api/apk/${apkId}`);
            
            if (response.data.success) {
                // Remove the deleted APK from the list
                setApkFiles(prevApkFiles => prevApkFiles.filter(apk => apk.id !== apkId));
                
                // If the deleted APK was selected, clear the selection
                if (selectedApk === apkId) {
                    setSelectedApk('');
                }
                
                // Show success message
                setUploadError('');
                setUploadSuccess(`"${apkName}" was deleted successfully`);
            } else {
                setUploadError(response.data.error || 'Failed to delete APK');
                setUploadSuccess('');
            }
        } catch (error) {
            console.error('Error deleting APK:', error);
            setUploadError('Failed to delete APK. Please try again.');
            setUploadSuccess('');
        } finally {
            // Clear the deleting state
            setDeletingApkId(null);
        }
    };

    // Function to check if a run is saved permanently
    const checkPermanentStatus = async (runId) => {
        try {
            const response = await axios.get(`${config.apiUrl}/api/runs/${runId}/permanent-status`);
            if (response.data.success) {
                setIsPermanentRun(response.data.isPermanent);
                setPermanentRunData(response.data.data);
            }
        } catch (error) {
            console.error('Error checking permanent status:', error);
        }
    };

    // Function to save run permanently
    const savePermanently = async () => {
        try {
            const response = await axios.post(`${config.apiUrl}/api/runs/${selectedDirectory}/save-permanent`, {
                label: permanentLabel,
                savedBy: localStorage.getItem('userName') || 'Unknown User'
            });

            if (response.data.success) {
                alert('Run saved permanently!');
                setShowSavePermanentModal(false);
                setPermanentLabel('');
                checkPermanentStatus(selectedDirectory);
            } else {
                alert('Failed to save run: ' + response.data.error);
            }
        } catch (error) {
            console.error('Error saving run permanently:', error);
            alert('Error saving run: ' + error.message);
        }
    };

    // Add to useEffect for directory change
    useEffect(() => {
        if (selectedDirectory && selectedDirectory !== 'dynamic_path') {
            checkPermanentStatus(selectedDirectory);
        }
    }, [selectedDirectory]);

    // Modify the delete function to handle permanent runs
    const deleteRun = async (runId) => {
        try {
            // First check if the run is permanent
            const response = await axios.get(`${config.apiUrl}/api/runs/${runId}/permanent-status`);
            if (response.data.isPermanent) {
                const isAdmin = localStorage.getItem('isAdmin') === 'true';
                if (!isAdmin) {
                    alert(`This run is saved permanently as "${response.data.data.label}" and cannot be deleted without admin permission.`);
                    return;
                }
                
                // If admin, ask for confirmation with permanent run details
                if (!window.confirm(`WARNING: You are about to delete a permanently saved run:\n\nLabel: ${response.data.data.label}\nSaved by: ${response.data.data.savedBy}\nSaved on: ${new Date(response.data.data.savedAt).toLocaleString()}\n\nAre you sure?`)) {
                    return;
                }
            } else {
                // Normal delete confirmation
                if (!window.confirm(`Are you sure you want to delete all data for run "${runId}"? This action cannot be undone.`)) {
                    return;
                }
            }
            
            setIsLoading(true);
            const deleteResponse = await axios.delete(`${config.apiUrl}/api/run/${runId}`, {
                params: { override: localStorage.getItem('isAdmin') === 'true' }
            });
            
            if (deleteResponse.data.success) {
                alert(`Run ${runId} deleted successfully`);
                await fetchDirectories();
                if (selectedDirectory === runId) {
                    setSelectedDirectory(directories.length > 1 ? directories[0].runId : 'dynamic_path');
                    setData([]);
                }
                await fetchTestStatuses();
            } else {
                alert(`Failed to delete run: ${deleteResponse.data.error}`);
            }
        } catch (error) {
            console.error('Error deleting run:', error);
            alert(`Error deleting run: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    // Add function to delete all runs
    const deleteAllRuns = async () => {
        // Get product name from localStorage
        const productName = localStorage.getItem('productName');
        if (!productName) {
            alert('No product selected. Please select a product first.');
            return;
        }
        
        // Show confirmation dialog with strong warning
        if (!window.confirm(`⚠️ WARNING: This will delete ALL test runs, screenshots, and logs for ${productName}. This action CANNOT be undone. Are you absolutely sure?`)) {
            return; // User cancelled
        }
        
        // Second confirmation for safety
        if (!window.confirm(`Please confirm once more that you want to delete ALL data from ALL test runs for ${productName}.`)) {
            return; // User cancelled the second confirmation
        }
        
        try {
            setIsLoading(true);
            const response = await axios.delete(`${config.apiUrl}/api/runs/all`, {
                params: { product: productName.toLowerCase() }
            });
            if (response.data.success) {
                // Show success message with details
                alert(`All runs for ${productName} deleted successfully!\n\nDeleted: ${response.data.deletedData.runs} runs, ${response.data.deletedData.screenshots} screenshots`);
                
                // Reset state
                setDirectories([]);
                setSelectedDirectory('dynamic_path');
                setData([]);
                
                // Refresh directories and test statuses
                await fetchDirectories();
                await fetchTestStatuses();
            } else {
                alert(`Failed to delete all runs: ${response.data.error}`);
            }
        } catch (error) {
            console.error('Error deleting all runs:', error);
            alert(`Error deleting all runs: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    // Function to download a complete report as ZIP
    const downloadCompleteReport = () => {
        if (selectedDirectory === 'dynamic_path') return;
        
        // Open the download URL in a new tab
        window.open(`${config.apiUrl}/api/download-report/${selectedDirectory}`, '_blank');
    };

    // Add useEffect for countdown timer
    useEffect(() => {
        let timerInterval = null;
        
        // Initialize timer when monkey starts running
        if (monkeyStatus.isRunning && !timeRemaining && monkeyStatus.timeout) {
            // Set initial time in seconds
            const initialTimeInSeconds = monkeyStatus.timeout * 60;
            setTimeRemaining(initialTimeInSeconds);
            
            // Set up the countdown timer
            timerInterval = setInterval(() => {
                setTimeRemaining(prevTime => {
                    if (prevTime <= 1) {
                        clearInterval(timerInterval);
                        return 0;
                    }
                    return prevTime - 1;
                });
            }, 1000);
        }
        
        // Reset timer when monkey stops
        if (!monkeyStatus.isRunning && timeRemaining !== null) {
            setTimeRemaining(null);
        }
        
        // Cleanup interval on unmount or when dependencies change
        return () => {
            if (timerInterval) {
                clearInterval(timerInterval);
            }
        };
    }, [monkeyStatus.isRunning, monkeyStatus.timeout, timeRemaining]);

    // Function to format seconds into MM:SS
    const formatTimeRemaining = (seconds) => {
        if (!seconds && seconds !== 0) return "--:--";
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    // Poll for monkey status updates
    useEffect(() => {
        checkMonkeyStatus();
        
        const intervalId = setInterval(checkMonkeyStatus, 1000); // Poll every 1 second for smoother countdown
        return () => clearInterval(intervalId);
    }, []);

    // Add useEffect for product-specific app selection
    useEffect(() => {
        // Get current product from localStorage
        const currentProduct = localStorage.getItem('productName');
        
        if (currentProduct) {
            console.log('Checking app selection for product:', currentProduct);
            
            // Get all apps that match the current product
            const productSpecificApps = Object.keys(appConfigs).filter(app => 
                app.toLowerCase().startsWith(currentProduct.toLowerCase())
            );
            
            // If we have product-specific apps and current selection doesn't match
            if (productSpecificApps.length > 0 && 
                !selectedApp?.toLowerCase().startsWith(currentProduct.toLowerCase())) {
                
                console.log(`Current app ${selectedApp} doesn't match product ${currentProduct}`);
                
                // Try to get previously selected app for this product
                const savedProductApp = localStorage.getItem(`lastSelectedApp_${currentProduct}`);
                
                if (savedProductApp && savedProductApp.toLowerCase().startsWith(currentProduct.toLowerCase())) {
                    console.log(`Using saved product-specific app: ${savedProductApp}`);
                    setSelectedApp(savedProductApp);
                } else {
                    // Use first matching app as fallback
                    console.log(`Using first product-specific app: ${productSpecificApps[0]}`);
                    setSelectedApp(productSpecificApps[0]);
                }
                
                // Clear conflicting settings
                if (currentProduct === 'rummycircle') {
                    localStorage.removeItem('lastSelectedApp_my11circle');
                } else if (currentProduct === 'my11circle') {
                    localStorage.removeItem('lastSelectedApp_rummycircle');
                }
            }
        }
    }, [localStorage.getItem('productName'), appConfigs]); // Re-run when product or available apps change

    // Fetch cold/warm start times when selectedDirectory changes
    useEffect(() => {
        if (selectedDirectory && selectedDirectory !== 'dynamic_path') {
            axios.get(`${config.apiUrl}/api/start-times/${selectedDirectory}`)
                .then(res => {
                    if (res.data.success) setStartTimes(res.data.data);
                    else setStartTimes(null);
                })
                .catch(() => setStartTimes(null));
        } else {
            setStartTimes(null);
        }
    }, [selectedDirectory]);

    // Function to fetch exceptions
    const fetchExceptions = async () => {
        try {
            const response = await axios.get(`${config.apiUrl}/api/exceptions/${selectedDirectory}`);
            if (response.data.success) {
                setExceptions(response.data.exceptions);
                // Extract unique exception types from the data
                const types = [...new Set(response.data.exceptions.map(e => e.type))];
                setExceptionTypes(types);
            } else {
                console.error('Failed to fetch exceptions:', response.data.error);
            }
        } catch (error) {
            console.error('Error fetching exceptions:', error);
        }
    };

    // Function to get exception distribution data
    const getExceptionDistributionData = () => {
        const colors = [
            'rgba(255, 99, 132, 0.8)',   // red
            'rgba(54, 162, 235, 0.8)',   // blue
            'rgba(255, 206, 86, 0.8)',   // yellow
            'rgba(75, 192, 192, 0.8)',   // green
            'rgba(153, 102, 255, 0.8)',  // purple
            'rgba(255, 159, 64, 0.8)'    // orange
        ];

        const counts = exceptionTypes.map(type => 
            exceptions.filter(e => e.type === type).length
        );

        return {
            labels: exceptionTypes,
            datasets: [{
                data: counts,
                backgroundColor: colors.slice(0, exceptionTypes.length),
                borderColor: colors.slice(0, exceptionTypes.length),
                borderWidth: 1
            }]
        };
    };

    // Function to get exception trend data
    const getExceptionTrendData = () => {
        // Group exceptions by date
        const groupedByDate = exceptions.reduce((acc, exception) => {
            const date = new Date(exception.timestamp).toLocaleDateString();
            if (!acc[date]) {
                acc[date] = { total: 0, new: 0 };
            }
            acc[date].total++;
            if (exception.isNew) {
                acc[date].new++;
            }
            return acc;
        }, {});

        const dates = Object.keys(groupedByDate).sort();

        return {
            labels: dates,
            datasets: [
                {
                    label: 'Total Exceptions',
                    data: dates.map(date => groupedByDate[date].total),
                    borderColor: 'rgba(255, 99, 132, 1)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    fill: true
                },
                {
                    label: 'New Exceptions',
                    data: dates.map(date => groupedByDate[date].new),
                    borderColor: 'rgba(54, 162, 235, 1)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    fill: true
                }
            ]
        };
    };

    // Add useEffect to fetch exceptions when directory changes
    useEffect(() => {
        if (selectedDirectory && selectedDirectory !== 'dynamic_path') {
            fetchExceptions();
        }
    }, [selectedDirectory]);

    // Function to mark an exception as reviewed
    const markExceptionAsReviewed = async (exceptionId) => {
        try {
            const response = await axios.post(`${config.apiUrl}/api/exceptions/${exceptionId}/review`);
            if (response.data.success) {
                // Update local state
                setExceptions(prevExceptions => 
                    prevExceptions.map(exception => 
                        exception._id === exceptionId 
                            ? { ...exception, isNew: false }
                            : exception
                    )
                );
            }
        } catch (error) {
            console.error('Error marking exception as reviewed:', error);
        }
    };

    // Function to get exception type badge class
    const getExceptionTypeBadgeClass = (type) => {
        switch (type.toLowerCase()) {
            case 'exception':
                return 'bg-danger';
            case 'error':
                return 'bg-warning';
            case 'fatal':
                return 'bg-dark';
            case 'jsexceptionhandler':
                return 'bg-info';
            default:
                return 'bg-secondary';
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
                {/* Control Panel */}
                <div className="row mb-4">
                    <div className="col-md-12">
                        <div className="card">
                            <div className="card-header d-flex justify-content-between align-items-center">
                                <h5 className="mb-0">Control Panel</h5>
                                <img 
                                    src="logo.svg" 
                                    alt="Company Logo" 
                                    className="company-logo" 
                                />
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    <div className="col-md-4 mb-3">
                                        <label htmlFor="deviceSelect" className="form-label d-flex align-items-center">
                                            Select Device
                                            <div className="position-relative">
                                                <button 
                                                    type="button" 
                                                    className="btn btn-sm btn-info ms-2 text-white" 
                                                    style={{ padding: '0 5px', fontSize: '10px', borderRadius: '50%', width: '18px', height: '18px', lineHeight: '10px' }}
                                                    onClick={() => setShowDeviceInfo(!showDeviceInfo)}
                                                >
                                                    i
                                                </button>
                                                
                                                {showDeviceInfo && (
                                                    <div 
                                                        className="position-absolute bg-light border rounded p-2 shadow-sm" 
                                                        style={{ 
                                                            width: '250px', 
                                                            top: '100%', 
                                                            left: '0', 
                                                            zIndex: 1000,
                                                            fontSize: '14px',
                                                            marginTop: '5px'
                                                        }}
                                                    >
                                                        <p className="mb-1">Devices are configured via Product Config</p>
                                                        <p className="mb-0">You can configure the devices in the Product Config using Configurations Overlay</p>
                                                        <button 
                                                            className="btn btn-sm btn-link p-0 mt-1 float-end" 
                                                            onClick={() => setShowDeviceInfo(false)}
                                                        >
                                                            Close
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </label>
                                        <select 
                                            id="deviceSelect" 
                                            className="form-select"
                                            value={selectedDevice}
                                            onChange={(e) => setSelectedDevice(e.target.value)}
                                            disabled={monkeyStatus.isRunning}
                                        >
                                            {devices.map((device, index) => (
                                                <option key={index} value={device}>{device}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-4 mb-3">
                                        <label htmlFor="appSelect" className="form-label d-flex align-items-center">
                                            Select App
                                            <div className="position-relative">
                                                <button 
                                                    type="button" 
                                                    className="btn btn-sm btn-info ms-2 text-white" 
                                                    style={{ padding: '0 5px', fontSize: '10px', borderRadius: '50%', width: '18px', height: '18px', lineHeight: '10px' }}
                                                    onClick={() => setShowAppInfo(!showAppInfo)}
                                                >
                                                    i
                                                </button>
                                                
                                                {showAppInfo && (
                                                    <div 
                                                        className="position-absolute bg-light border rounded p-2 shadow-sm" 
                                                        style={{ 
                                                            width: '250px', 
                                                            top: '100%', 
                                                            left: '0', 
                                                            zIndex: 1000,
                                                            fontSize: '14px',
                                                            marginTop: '5px'
                                                        }}
                                                    >
                                                        <p className="mb-1">These apps are configured in individual JSON files in the config/apps directory.</p>
                                                        <p className="mb-0">Each app has specific package name and activity settings for testing.</p>
                                                        <button 
                                                            className="btn btn-sm btn-link p-0 mt-1 float-end" 
                                                            onClick={() => setShowAppInfo(false)}
                                                        >
                                                            Close
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </label>
                                        <select
                                            id="appSelect"
                                            className="form-select"
                                            value={selectedApp}
                                            onChange={e => setSelectedApp(e.target.value)}
                                        >
                                            {Object.keys(appConfigs).map(appKey => (
                                                <option key={appKey} value={appKey}>
                                                    {appKey}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-4 mb-3">
                                        <label htmlFor="durationSelect" className="form-label">Test Duration</label>
                                        <select 
                                            id="durationSelect" 
                                            className="form-select"
                                            value={testDuration}
                                            onChange={(e) => setTestDuration(parseInt(e.target.value))}
                                            disabled={monkeyStatus.isRunning}
                                        >
                                            {[1, 2, 5, 10, 15, 20, 30, 45, 60].map(duration => (
                                                <option key={duration} value={duration}>{duration} {duration === 1 ? 'minute' : 'minutes'}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                
                                {/* Moved action buttons below dropdowns */}
                                <div className="row mt-3">
                                    <div className="col-12 d-flex justify-content-center">
                                        <div className="d-flex gap-2">
                                            <button 
                                                className={`btn ${monkeyStatus.isRunning ? 'btn-danger' : 'btn-primary'}`}
                                                onClick={monkeyStatus.isRunning ? stopMonkey : handleStartButtonClick}
                                                disabled={!selectedDevice}
                                            >
                                                {monkeyStatus.isRunning ? (
                                                    <>
                                                        <i className="bi bi-stop-fill me-1"></i> Stop Monkey
                                                    </>
                                                ) : (
                                                    <>
                                                        <i className="bi bi-play-fill me-1"></i> Start Monkey
                                                    </>
                                                )}
                                            </button>
                                            <button 
                                                className="btn btn-secondary"
                                                onClick={toggleConfigPanel}
                                            >
                                                <i className="bi bi-gear me-1"></i> Configurations
                                            </button>
                                            <a 
                                                href="/analysis" 
                                                target="_blank" 
                                                rel="noopener noreferrer" 
                                                className="btn btn-info text-white"
                                            >
                                                <i className="bi bi-graph-up me-1"></i> Analysis
                                            </a>
                                        </div>
                                    </div>
                                </div>
                                
                                <div className="mt-3">
                                    {/* Monkey Status */}
                                    <div>
                                        <strong>Current Monkey Status:</strong>{" "}
                                        {monkeyStatus.isRunning || (monkeyStatus.monkeyStatus && monkeyStatus.monkeyStatus.isRunning)
                                            ? <span className="text-success">
                                                {monkeyStatus.monkeyStatus && monkeyStatus.monkeyStatus.status 
                                                    ? monkeyStatus.monkeyStatus.status.replace('MONKEY_', '') 
                                                    : 'Running'}
                                              </span>
                                            : <span className="text-muted">Not running</span>
                                        }
                                        {typeof monkeyStatus.pid === "number" && (
                                            <span className="ms-3">
                                                <strong>PID:</strong> {monkeyStatus.pid}
                                            </span>
                                        )}
                                        {monkeyStatus.isRunning && (
                                            <span className="ms-3">
                                                <strong>Duration:</strong> {monkeyStatus.timeout || testDuration} minutes
                                                {timeRemaining !== null && (
                                                    <span className="ms-2 badge bg-info">
                                                        Remaining: {formatTimeRemaining(timeRemaining)}
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </div>
                                    
                                    {/* WebdriverIO Test Status */}
                                    <div className="mt-1">
                                        <strong>Mobile Test Status:</strong>{" "}
                                        {(testStatus.isRunning || monkeyStatus.isRunning) && testStatus.type === 'wdio'
                                            ? <span>
                                                <span className="text-info">
                                                    <b>{testStatus.testName}</b>
                                                </span>
                                                {testStatus.status && (
                                                    <span className="ms-2">- Status: <span className={
                                                        testStatus.status === 'PASSED' || 
                                                        testStatus.status === 'MONKEY_COMPLETED' 
                                                            ? 'text-success' 
                                                            : 'text-danger'
                                                    }>
                                                        {testStatus.status}
                                                    </span></span>
                                                )}
                                                {timeRemaining !== null && testStatus.isRunning && (
                                                    <span className="ms-2 badge bg-info">
                                                        Time remaining: {formatTimeRemaining(timeRemaining)}
                                                    </span>
                                                )}
                                                {testStatus.error && (
                                                    <div className="mt-1 text-danger">
                                                        <small>Error: {testStatus.error}</small>
                                                    </div>
                                                )}
                                            </span>
                                            : <span className="text-muted">No test running</span>
                                        }
                                    </div>
                                    
                                    {/* Monkey Status Errors */}
                                    {monkeyStatus.monkeyStatus && monkeyStatus.monkeyStatus.error && (
                                        <div className="mt-1">
                                            <span className="text-danger">
                                                <small>Monkey Error: {monkeyStatus.monkeyStatus.error}</small>
                                            </span>
                                        </div>
                                    )}
                                </div>
                                
                                {/* Live updating indicator */}
                                {liveUpdating && (
                                    <div className="mt-2 d-flex align-items-center text-info">
                                        <div className="spinner-grow spinner-grow-sm me-2" role="status">
                                            <span className="visually-hidden">Updating...</span>
                                        </div>
                                        <span>Live updating...</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* APK Upload/Select Modal */}
                {showApkModal && (
                    <div className="modal-overlay">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h4>Upload or Select APK</h4>
                                <button className="close-button" onClick={toggleApkModal}>×</button>
                            </div>
                            <div className="modal-body">
                                {/* APK Upload Section */}
                                <div className="mb-4">
                                    <h5>Upload New APK</h5>
                                    <div className="mb-3">
                                        <input 
                                            type="file" 
                                            className="form-control" 
                                            accept=".apk"
                                            onChange={handleApkUpload}
                                            disabled={isUploading}
                                        />
                                    </div>
                                    
                                    {isUploading && (
                                        <div className="progress mb-3">
                                            <div 
                                                className="progress-bar" 
                                                role="progressbar" 
                                                style={{ width: `${uploadProgress}%` }}
                                                aria-valuenow={uploadProgress} 
                                                aria-valuemin="0" 
                                                aria-valuemax="100"
                                            >
                                                {uploadProgress}%
                                            </div>
                                        </div>
                                    )}
                                    
                                    {uploadError && (
                                        <div className="alert alert-danger">{uploadError}</div>
                                    )}
                                    
                                    {uploadSuccess && (
                                        <div className="alert alert-success">{uploadSuccess}</div>
                                    )}
                                </div>
                                
                                {/* APK Selection Section */}
                                <div>
                                    <h5>Select Existing APK</h5>
                                    {apkFiles.length === 0 ? (
                                        <p>No APK files available. Upload one above.</p>
                                    ) : (
                                        <div className="list-group">
                                            {apkFiles.map(apk => (
                                                <div
                                                    key={apk.id}
                                                    className={`list-group-item list-group-item-action ${selectedApk === apk.id ? 'active' : ''}`}
                                                    onClick={() => setSelectedApk(apk.id)}
                                                >
                                                    <div className="d-flex justify-content-between align-items-center">
                                                        <div>
                                                            <strong>{apk.name}</strong>
                                                            <div className="small text-muted">
                                                                Size: {(apk.size / (1024 * 1024)).toFixed(2)} MB
                                                            </div>
                                                        </div>
                                                        <div className="d-flex align-items-center">
                                                            <div className="text-muted me-3">
                                                                {new Date(apk.uploadDate).toLocaleString()}
                                                            </div>
                                                            <button 
                                                                className={`btn btn-sm ${selectedApk === apk.id ? 'btn-danger' : 'btn-outline-danger'}`}
                                                                onClick={(e) => handleDeleteApk(apk.id, apk.name, e)}
                                                                title="Delete APK"
                                                                disabled={deletingApkId === apk.id}
                                                            >
                                                                {deletingApkId === apk.id ? (
                                                                    <>
                                                                        <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                                                                        Deleting...
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <i className="bi bi-trash"></i> Delete
                                                                    </>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button 
                                    className="btn btn-secondary" 
                                    onClick={toggleApkModal}
                                >
                                    Cancel
                                </button>
                                <button 
                                    className="btn btn-primary" 
                                    onClick={toggleApkModal}
                                    disabled={!selectedApk}
                                >
                                    Confirm Selection
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Configuration Panel Overlay */}
                <ConfigPanel 
                    isOpen={showConfigPanel} 
                    onClose={toggleConfigPanel} 
                    selectedApp={selectedApp}
                    productName={localStorage.getItem('productName')} // Explicitly pass the product name
                />
                
                {/* Test Method Selection Modal */}
                {showTestModal && (
                    <div className="modal-overlay">
                        <div className="modal-content" style={{ maxWidth: '700px' }}>
                            <div className="modal-header">
                                <h4>Test Setup</h4>
                                <button className="close-button" onClick={closeTestModal}>×</button>
                            </div>
                            <div className="modal-body">
                                {/* APK Upload/Selection Section */}
                                <div className="mb-4">
                                    <h5 className="fw-bold border-bottom pb-2 mb-3">1. Upload or Select APK</h5>
                                    
                                    {/* APK Upload Section */}
                                    <div className="mb-4">
                                        <h6>Upload New APK</h6>
                                        <div className="mb-3">
                                            <input 
                                                type="file" 
                                                className="form-control" 
                                                accept=".apk"
                                                onChange={handleApkUpload}
                                                disabled={isUploading}
                                            />
                                        </div>
                                        
                                        {isUploading && (
                                            <div className="progress mb-3">
                                                <div 
                                                    className="progress-bar" 
                                                    role="progressbar" 
                                                    style={{ width: `${uploadProgress}%` }}
                                                    aria-valuenow={uploadProgress} 
                                                    aria-valuemin="0" 
                                                    aria-valuemax="100"
                                                >
                                                    {uploadProgress}%
                                                </div>
                                            </div>
                                        )}
                                        
                                        {uploadError && (
                                            <div className="alert alert-danger">{uploadError}</div>
                                        )}
                                        
                                        {uploadSuccess && (
                                            <div className="alert alert-success">{uploadSuccess}</div>
                                        )}
                                    </div>
                                    
                                    {/* APK Selection Section */}
                                    <div>
                                        <h6>Select Existing APK</h6>
                                        {apkFiles.length === 0 ? (
                                            <p>No APK files available. Upload one above.</p>
                                        ) : (
                                            <div className="list-group">
                                                {apkFiles.map(apk => (
                                                    <div
                                                        key={apk.id}
                                                        className={`list-group-item list-group-item-action ${selectedApk === apk.id ? 'active' : ''}`}
                                                        onClick={() => setSelectedApk(apk.id)}
                                                    >
                                                        <div className="d-flex justify-content-between align-items-center">
                                                            <div>
                                                                <strong>{apk.name}</strong>
                                                                <div className="small text-muted">
                                                                    Size: {(apk.size / (1024 * 1024)).toFixed(2)} MB
                                                                </div>
                                                            </div>
                                                            <div className="d-flex align-items-center">
                                                                <div className="text-muted me-3">
                                                                    {new Date(apk.uploadDate).toLocaleString()}
                                                                </div>
                                                                <button 
                                                                    className={`btn btn-sm ${selectedApk === apk.id ? 'btn-danger' : 'btn-outline-danger'}`}
                                                                    onClick={(e) => handleDeleteApk(apk.id, apk.name, e)}
                                                                    title="Delete APK"
                                                                    disabled={deletingApkId === apk.id}
                                                                >
                                                                    {deletingApkId === apk.id ? (
                                                                        <>
                                                                            <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                                                                            Deleting...
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <i className="bi bi-trash"></i> Delete
                                                                        </>
                                                                    )}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Selected APK Status */}
                                {selectedApk ? (
                                    <div className="alert alert-info mb-4">
                                        <i className="bi bi-info-circle me-2"></i>
                                        Selected APK: <strong>{apkFiles.find(apk => apk.id === selectedApk)?.name || 'Unknown APK'}</strong>
                                    </div>
                                ) : (
                                    <div className="alert alert-warning mb-4">
                                        <i className="bi bi-exclamation-triangle me-2"></i>
                                        No APK selected. Tests requiring app installation may fail.
                                    </div>
                                )}
                                
                                {/* Test Selection Section */}
                                <div>
                                    <h5 className="fw-bold border-bottom pb-2 mb-3">2. Select Test Method</h5>
                                    {isLoadingTests ? (
                                        <div className="text-center py-3">
                                            <div className="spinner-border" role="status">
                                                <span className="visually-hidden">Loading...</span>
                                            </div>
                                            <p className="mt-2">Loading available tests...</p>
                                        </div>
                                    ) : (
                                        <>
                                            {availableTests.length === 0 ? (
                                                <div className="alert alert-info">
                                                    No test methods available. You can proceed with Monkey test only.
                                                </div>
                                            ) : (
                                                <>
                                                    <p>Select a test method to run before Monkey test:</p>
                                                    <div className="list-group mb-3">
                                                        {availableTests.map(test => (
                                                            <button
                                                                key={test.id}
                                                                type="button"
                                                                className={`list-group-item list-group-item-action ${selectedTest === test.id ? 'active' : ''}`}
                                                                onClick={() => setSelectedTest(test.id)}
                                                            >
                                                                <div className="d-flex w-100 justify-content-between">
                                                                    <h5 className="mb-1">{test.name}</h5>
                                                                </div>
                                                                <p className="mb-1">{test.description}</p>
                                                                <small>{test.type}</small>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button 
                                    className="btn btn-secondary" 
                                    onClick={closeTestModal}
                                >
                                    Cancel
                                </button>
                                <button 
                                    className="btn btn-primary" 
                                    onClick={() => {
                                        const apkName = selectedApk 
                                            ? apkFiles.find(a => a.id === selectedApk)?.name 
                                            : 'None';
                                        const testName = availableTests.find(t => t.id === selectedTest)?.name || 'None';
                                            
                                        const message = `Start Monkey with:\n\nApp: ${appConfigs[selectedApp]?.appName || selectedApp}\nAPK: ${apkName}\nTest: ${testName}`;
                                        
                                        if (window.confirm(message)) {
                                            startMonkeyWithTest();
                                        }
                                    }}
                                    disabled={isLoadingTests || monkeyStatus.isRunning || !selectedTest}
                                >
                                    Start Monkey
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Add Version Modal - new separate modal for version input */}
                {showVersionModal && (
                    <div className="modal-overlay">
                        <div className="modal-content" style={{ maxWidth: '600px' }}>
                            <div className="modal-header">
                                <h4>Enter App Details</h4>
                                <button className="close-button" onClick={() => setShowVersionModal(false)}>×</button>
                            </div>
                            <div className="modal-body">
                                {/* Device Setup Section */}
                                <div className="mb-4 p-3 border rounded" style={{ backgroundColor: '#f8f9fa' }}>
                                    <h5 className="text-primary mb-3">
                                        <i className="bi bi-phone me-2"></i>
                                        Device Setup Required
                                    </h5>
                                    <div className="alert alert-warning mb-3">
                                        <i className="bi bi-exclamation-triangle me-2"></i>
                                        <strong>Important:</strong> Please configure your device with the required apps before starting the test.
                                    </div>
                                    <p className="mb-3 text-muted">
                                        Use the device control interface to install and configure apps on your device. 
                                        This ensures all necessary applications are properly set up before running automated tests.
                                    </p>
                                    <button 
                                        className="btn btn-primary btn-sm"
                                        onClick={() => window.open('http://192.168.100.38:7100/#!/control/85ae52df', '_blank')}
                                    >
                                        <i className="bi bi-gear me-2"></i>
                                        Open Device Control Interface
                                    </button>
                                </div>

                                <div className="mb-4">
                                    <label htmlFor="manualApkVersion" className="form-label">App Name or Version</label>
                                    <input
                                        id="manualApkVersion"
                                        type="text"
                                        className="form-control mb-3"
                                        placeholder="Enter APK version (e.g. 100.23)"
                                        value={manualApkVersion}
                                        onChange={(e) => setManualApkVersion(e.target.value)}
                                    />
                                    <small className="text-muted">
                                        Enter the version of the already installed app. This helps with tracking tests.
                                    </small>
                                </div>
                                
                                <div className="mb-4">
                                    <label htmlFor="rnBuild" className="form-label">RN Build (Optional - for Code Coverage)</label>
                                    <input
                                        id="rnBuild"
                                        type="text"
                                        className="form-control mb-3"
                                        placeholder="e.g. 10.0.0-story-TNR-225-631/PS/584"
                                        value={rnBuild}
                                        onChange={(e) => setRnBuild(e.target.value)}
                                    />
                                    <small className="text-muted">
                                        Optional: Enter RN Build version for code coverage analysis. If provided, coverage report will be generated after test completion.
                                    </small>
                                </div>
                                
                                <div className="d-flex justify-content-end mt-4">
                                    <button 
                                        className="btn btn-secondary me-2"
                                        onClick={() => setShowVersionModal(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={startMonkeyOnInstalledApp}
                                    >
                                        Continue
                                    </button>
                                        </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* AI Summary Overlay */}
                {showOverlay && (
                    <div className="overlay">
                        <div className="overlay-content">
                            <h5>AI Summary</h5>
                            <pre>{aiSummary || 'No summary available.'}</pre>
                            <button className="btn btn-secondary" onClick={handleCloseOverlay}>
                                Close
                                    </button>
                        </div>
                    </div>
                )}
                
                {/* Logs Overlay */}
                {showLogsOverlay && (
                    <div className="overlay">
                        <div className="overlay-content" style={{ maxWidth: '800px', maxHeight: '90vh' }}>
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h4>Logs & Recordings</h4>
                                <button className="btn-close" onClick={handleCloseLogsOverlay}></button>
                            </div>
                            
                            {logFiles.length === 0 ? (
                                <div className="text-center py-4">
                                    <i className="bi bi-file-earmark-x fs-1 text-muted mb-3"></i>
                                    <p className="lead">No log files found for this test run.</p>
                                </div>
                            ) : (
                                <>
                                    <div className="d-flex justify-content-end mb-3">
                                    <button 
                                            className="btn btn-success btn-sm"
                                            onClick={downloadCompleteReport}
                                        >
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
                                                            {file.isRecording ? 'Screen Recording' : formatLogFileDisplay(file)}
                                                        </td>
                                                        <td>
                                                            <small className="text-muted">
                                                                {file.isRecording ? 'Video' : formatLogFilenameToIST(file.name)}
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
                                                                    onClick={() => downloadLogFile(file.path, file.isRecording)}
                                                                    title="Download file"
                                                                    disabled={file.isRecording && !file.available}
                                                                >
                                                                    <i className="bi bi-download"></i>
                                                                </button>
                                                                {file.isRecording ? (
                                                                    <button 
                                                                        className="btn btn-info"
                                                                        onClick={() => window.open(`${config.apiUrl}/api/recordings/view?runId=${encodeURIComponent(file.path.split('/')[0])}&filename=${encodeURIComponent(file.path.split('/')[1])}`, '_blank')}
                                                                        title={file.available ? "View recording" : "Recording not available"}
                                                                        disabled={!file.available}
                                                                    >
                                                                        <i className="bi bi-play-fill"></i> View
                                                                    </button>
                                                                ) : (
                                                                    <button 
                                                                        className="btn btn-info"
                                                                        onClick={() => viewLogFile(file.path, formatLogFileDisplay(file))}
                                                                        title="View log content"
                                                                    >
                                                                        <i className="bi bi-eye"></i> View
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
                                </>
                            )}
                            
                            <div className="text-end mt-3">
                                <button className="btn btn-secondary" onClick={handleCloseLogsOverlay}>
                                    Close
                                    </button>
                                </div>
                        </div>
                    </div>
                )}
                
                {/* Log Content Viewer Overlay */}
                {showLogContent && (
                    <div className="overlay">
                        <div className="overlay-content" style={{ maxWidth: '90%', maxHeight: '90vh' }}>
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h5>Log Content: {selectedLogName}</h5>
                                <button className="btn-close" onClick={handleCloseLogContent}></button>
                            </div>
                            {loadingLogContent ? (
                                <div className="text-center p-5">
                                    <div className="spinner-border" role="status">
                                        <span className="visually-hidden">Loading...</span>
                                    </div>
                                    <p className="mt-2">Loading log content...</p>
                                </div>
                            ) : (
                                <div className="log-content-container">
                                    <pre className="p-3 bg-light" style={{ maxHeight: '70vh', overflow: 'auto' }}>
                                        {selectedLogContent}
                                    </pre>
                                </div>
                            )}
                            <div className="text-end mt-3">
                                <button className="btn btn-secondary" onClick={handleCloseLogContent}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Crash Info Overlay */}
                {showCrashInfo && selectedRunStatus && selectedRunStatus.crashInfo && (
                    <div className="overlay">
                        <div className="overlay-content">
                            <h4 className="text-danger mb-4">Crash Details</h4>
                            <div className="text-left">
                                <p><strong>Screen:</strong> {selectedRunStatus.crashInfo.screen}</p>
                                <p><strong>Detected Keywords:</strong> {selectedRunStatus.crashInfo.detectedKeywords}</p>
                                <div className="mt-3 mb-3">
                                    <h5>Crash Text:</h5>
                                    <pre className="text-danger bg-light p-3">{selectedRunStatus.crashInfo.crashText}</pre>
                                </div>
                                {selectedRunStatus.crashInfo.screenshotPath && (
                                    <div>
                                        <h5>Crash Screenshot:</h5>
                                        <img 
                                            src={`/images/${selectedDirectory}/crash_${selectedRunStatus.crashInfo.screenshotPath.split('crash_')[1] || '0.png'}`}
                                            alt="Crash Screenshot" 
                                            className="img-fluid rounded mb-3" 
                                            style={{ maxWidth: '100%', maxHeight: '400px' }}
                                        />
                                    </div>
                                )}
                            </div>
                            <button className="btn btn-secondary mt-3" onClick={handleCloseCrashOverlay}>
                                Close
                            </button>
                        </div>
                    </div>
                )}
            </div>
        
            <div className="container mt-5">
                <h1 className="text-center mb-4">Smart Monkey Dashboard</h1>
                <h5 className="mb-3">Select Directory (Newest First)</h5>
                <input
                    type="text"
                    className="form-control mb-2"
                    placeholder="Search directories"
                    value={directorySearchTerm}
                    onChange={(e) => setDirectorySearchTerm(e.target.value)}
                />
                
                {directorySearchTerm && filteredDirectories.length === 0 && (
                    <div className="alert alert-info mb-2">
                        No directories match your search
                    </div>
                )}
                
                <div className="d-flex justify-content-between align-items-center mb-2">
                    <h5 className="mb-3">Select Directory (Newest First)</h5>
                    {directories.length > 0 && (
                        <button 
                            className="btn btn-danger" 
                            onClick={deleteAllRuns}
                            disabled={isLoading || monkeyStatus.isRunning}
                            title="Delete ALL test runs and data"
                        >
                            {isLoading ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                                    Working...
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-trash"></i> Delete All Runs
                                </>
                            )}
                        </button>
                    )}
                </div>
                
                <select
                    className="form-select mb-4"
                    value={selectedDirectory}
                    onChange={handleDirectoryChange}
                >
                    <option value="dynamic_path" disabled>
                        Select a directory
                    </option>
                    {filteredDirectories.map((dir, index) => (
                        <option 
                            key={index} 
                            value={dir.runId}
                            className={dir.isPermanent ? 'text-success fw-bold' : ''}
                        >
                            {formatDirectoryDisplay(dir)}
                        </option>
                    ))}
                </select>
                
                {/* Test Status Display */}
                {selectedRunStatus && 
                 // Only show when BOTH are running OR BOTH are not running
                 ((monkeyStatus.isRunning && selectedRunStatus.status === 'RUNNING') || 
                  (!monkeyStatus.isRunning && selectedRunStatus.status !== 'RUNNING')) && (
                    <div className="card mb-4">
                        <div className="card-header d-flex justify-content-between align-items-center">
                            <h4>Monkey Test Status {getStatusBadge(selectedRunStatus.status)}</h4>
                            <div>
                                {liveUpdating && (
                                    <span className="badge bg-info me-2">
                                        <span className="spinner-grow spinner-grow-sm me-1" role="status" aria-hidden="true"></span>
                                        Live Updates
                                    </span>
                                )}
                                {!monkeyStatus.isRunning && (
                                    <>
                                        {isPermanentRun ? (
                                            <span className="badge bg-success me-2" title={`Saved by ${permanentRunData?.savedBy} on ${new Date(permanentRunData?.savedAt).toLocaleString()}`}>
                                                <i className="bi bi-pin-fill"></i> {permanentRunData?.label}
                                            </span>
                                        ) : (
                                            <button
                                                className="btn btn-sm btn-success me-2"
                                                onClick={() => setShowSavePermanentModal(true)}
                                                title="Save this run permanently"
                                            >
                                                <i className="bi bi-pin"></i> Save Permanently
                                            </button>
                                        )}
                                        <button
                                            className="btn btn-sm btn-danger"
                                            onClick={() => deleteRun(selectedDirectory)}
                                            disabled={isLoading}
                                            title={isPermanentRun ? "This run is saved permanently" : "Delete all data for this run"}
                                        >
                                            <i className="bi bi-trash"></i> Delete
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                        <div className="card-body">
                            <div className="d-flex justify-content-between">
                                <div>
                                    <p><strong>Started (IST):</strong> {formatDateToIST(selectedRunStatus.startTime)}</p>
                                    {selectedRunStatus.endTime && (
                                        <p><strong>Ended (IST):</strong> {formatDateToIST(selectedRunStatus.endTime)}</p>
                                    )}
                                    {selectedRunStatus.duration && (
                                        <p><strong>Duration:</strong> {
                                            (() => {
                                                const seconds = Math.round(selectedRunStatus.duration / 1000);
                                                const minutes = Math.floor(seconds / 60);
                                                const remainingSeconds = seconds % 60;
                                                return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ${remainingSeconds} ${remainingSeconds === 1 ? 'second' : 'seconds'}`;
                                            })()
                                        }</p>
                                    )}
                                </div>
                                {selectedRunStatus.status === 'FAILED' && selectedRunStatus.crashInfo && (
                                    <button 
                                        className="btn btn-danger"
                                        onClick={viewCrashDetails}
                                    >
                                        View Crash Details
                                    </button>
                                )}
                            </div>
                            {/* Show test timestamp */}
                            <div className="text-muted small mt-1">
                                Updated: {formatDateToIST(selectedRunStatus.timestamp)}
                            </div>

                            {/* Add Performance Metrics */}
                            {selectedDirectory && (
                                <PerformanceMetrics runId={selectedDirectory} />
                            )}
                        </div>
                    </div>
                )}
                
                {/* Action Buttons - Moved above performance chart */}
                <div className="text-center mt-3 mb-4">
                    <button
                        className="btn btn-primary me-2"
                        onClick={handleAISummary}
                        disabled={isLoading || selectedDirectory === 'dynamic_path'}
                    >
                        {isLoading ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                                Generating AI Summary...
                            </>
                        ) : (
                            <>
                                <i className="bi bi-robot me-1"></i> View AI Summary
                            </>
                        )}
                    </button>
                    
                    <button 
                        className="btn btn-info me-2"
                        onClick={fetchLogFiles}
                        disabled={loadingLogs || selectedDirectory === 'dynamic_path'}
                    >
                        {loadingLogs ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                                Loading Logs...
                            </>
                        ) : (
                            <>
                                <i className="bi bi-file-text me-1"></i> View Logs & Recordings
                            </>
                        )}
                    </button>
                    
                    <button 
                        className="btn btn-success"
                        onClick={() => window.open(`${config.apiUrl}/api/coverage/report/${selectedDirectory}`, '_blank')}
                        disabled={selectedDirectory === 'dynamic_path'}
                        title="View Code Coverage Report"
                    >
                        <i className="bi bi-graph-up me-1"></i> Coverage Report
                    </button>
                </div>
                
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <h3>Performance Chart</h3>
                    {liveUpdating && (
                        <span className="badge bg-info">
                            <span className="spinner-grow spinner-grow-sm me-1" role="status" aria-hidden="true"></span>
                            Real-time Updates
                        </span>
                    )}
                </div>
                <div className="chart-container mb-2">
                    <Line key={data.length + '-main'} data={mainChartData} options={mainChartOptions} />
                {hoveredScreenshot && (
                        <div 
                            className="hover-screenshot"
                            style={{
                                left: `${mousePos.x}px`,
                                top: `${mousePos.y - 320}px` // Position above the cursor
                            }}
                        >
                        <img
                                src={hoveredScreenshot}
                                alt="Screenshot"
                                className="img-fluid rounded"
                        />
                    </div> 
                )}
                        </div>
                <div className="mb-4">
                    <h5>Battery Chart</h5>
                    <div className="chart-container mb-2">
                        <Line key={data.length + '-battery'} data={batteryChartData} options={batteryChartOptions} />
                    </div>
                            </div>
                <div className="mb-4">
                    <h5>Network Chart</h5>
                    <div className="chart-container mb-2">
                        <Line key={data.length + '-network'} data={networkChartData} options={networkChartOptions} />
                                </div>
                                    </div>
                <p className="text-muted text-center small mb-4">All timestamps are displayed in Indian Standard Time (UTC+5:30)</p>

                {/* Performance Statistics */}
                {data.length > 0 && (
                    <div className="card mb-4">
                        <div className="card-header">
                            <h5 className="mb-0">Performance Statistics</h5>
                        </div>
                        <div className="card-body">
                                    <div className="table-responsive">
                                <table className="table table-bordered table-striped">
                                    <thead className="table-dark">
                                                <tr>
                                            <th>Metric</th>
                                            <th>Average</th>
                                            <th>Minimum</th>
                                            <th>Maximum</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                        <tr>
                                            <td><strong>CPU Usage (%)</strong></td>
                                                        <td>
                                                {(data.reduce((sum, item) => sum + parseFloat(item.cpu), 0) / data.length).toFixed(2)}
                                                        </td>
                                                        <td>
                                                {Math.min(...data.map(item => parseFloat(item.cpu))).toFixed(2)}
                                                        </td>
                                                        <td>
                                                {Math.max(...data.map(item => parseFloat(item.cpu))).toFixed(2)}
                                                        </td>
                                        </tr>
                                        <tr>
                                            <td><strong>Memory Usage (MB)</strong></td>
                                            <td>
                                                {(data.reduce((sum, item) => sum + parseFloat(item.memory), 0) / data.length).toFixed(2)}
                                            </td>
                                            <td>
                                                {Math.min(...data.map(item => parseFloat(item.memory))).toFixed(2)}
                                            </td>
                                            <td>
                                                {Math.max(...data.map(item => parseFloat(item.memory))).toFixed(2)}
                                                        </td>
                                                    </tr>
                                        <tr>
                                            <td><strong>Frame Rate (FPS)</strong></td>
                                            <td>
                                                {(data.reduce((sum, item) => sum + parseFloat(item.frameRate), 0) / data.length).toFixed(2)}
                                            </td>
                                            <td>
                                                {Math.min(...data.map(item => parseFloat(item.frameRate))).toFixed(2)}
                                            </td>
                                            <td>
                                                {Math.max(...data.map(item => parseFloat(item.frameRate))).toFixed(2)}
                                            </td>
                                        </tr>
                                        <tr>
                                            <td><strong>Battery Level (%)</strong></td>
                                            <td>{(() => { const vals = data.map(i => i.batteryLevel).filter(v => v !== 'N/A').map(Number); return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.batteryLevel).filter(v => v !== 'N/A').map(Number); return vals.length ? Math.min(...vals).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.batteryLevel).filter(v => v !== 'N/A').map(Number); return vals.length ? Math.max(...vals).toFixed(2) : 'N/A'; })()}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>Battery Temp (°C)</strong></td>
                                            <td>{(() => { const vals = data.map(i => i.batteryTemp).filter(v => v !== 'N/A').map(Number); return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.batteryTemp).filter(v => v !== 'N/A').map(Number); return vals.length ? Math.min(...vals).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.batteryTemp).filter(v => v !== 'N/A').map(Number); return vals.length ? Math.max(...vals).toFixed(2) : 'N/A'; })()}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>Network Rx (KB)</strong></td>
                                            <td>{(() => { const vals = data.map(i => i.networkRx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.networkRx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? Math.min(...vals).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.networkRx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? Math.max(...vals).toFixed(2) : 'N/A'; })()}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>Network Tx (KB)</strong></td>
                                            <td>{(() => { const vals = data.map(i => i.networkTx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.networkTx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? Math.min(...vals).toFixed(2) : 'N/A'; })()}</td>
                                            <td>{(() => { const vals = data.map(i => i.networkTx).filter(v => v && v !== 'N/A').map(v => parseFloat(v.toString().replace(' KB', ''))); return vals.length ? Math.max(...vals).toFixed(2) : 'N/A'; })()}</td>
                                        </tr>
                                            </tbody>
                                        </table>
                            </div>
                        </div>
                    </div>
                )}
                
                {/* Cold/Warm Start Times Section */}
                {startTimes && (
                    <div className="card mb-4">
                        <div className="card-header">
                            <h5 className="mb-0">Cold & Warm Start Times</h5>
                            </div>
                        <div className="card-body">
                            <div className="table-responsive">
                                <table className="table table-bordered table-striped">
                                    <thead className="table-dark">
                                        <tr>
                                            <th></th>
                                            <th>Total Time (ms)</th>
                                            <th>Wait Time (ms)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td><strong>Cold Start</strong></td>
                                            <td>{startTimes.coldStartTime?.total ?? 'N/A'}</td>
                                            <td>{startTimes.coldStartTime?.wait ?? 'N/A'}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>Warm Start</strong></td>
                                            <td>{startTimes.warmStartTime?.total ?? 'N/A'}</td>
                                            <td>{startTimes.warmStartTime?.wait ?? 'N/A'}</td>
                                        </tr>
                                    </tbody>
                                </table>
                                    </div>
                        </div>
                    </div>
                )}
                
                {/* Real-Time Data */}
                {data.length > 0 && (
                    <div className="card mb-4">
                        <div className="card-header">
                            <h5 className="mb-0">Real-Time Data</h5>
                                </div>
                        <div className="card-body">
                            <div className="table-responsive">
                                <table className="table table-bordered table-striped">
                                    <thead className="table-dark">
                        <tr>
                            <th>Timestamp (IST)</th>
                            <th>CPU</th>
                            <th>Memory</th>
                            <th>Frame Rate</th>
                                            <th>Battery Level</th>
                                            <th>Battery Temp</th>
                                            <th>Network Rx</th>
                                            <th>Network Tx</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((item, index) => (
                            <tr key={index}>
                                <td>{formatDateToIST(item.timestamp)}</td>
                                <td>{item.cpu}</td>
                                <td>{item.memory}</td>
                                <td>{item.frameRate}</td>
                                                <td>{item.batteryLevel}</td>
                                                <td>{item.batteryTemp}</td>
                                                <td>{item.networkRx}</td>
                                                <td>{item.networkTx}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* Exceptions Overview Section */}
                <div className="card mb-4">
                    <div className="card-header d-flex justify-content-between align-items-center">
                        <h5 className="mb-0">Exceptions Overview</h5>
                        <div>
                            <button 
                                className="btn btn-sm btn-outline-secondary me-2"
                                onClick={() => fetchExceptions()}
                                disabled={selectedDirectory === 'dynamic_path'}
                            >
                                <i className="bi bi-arrow-clockwise"></i> Refresh
                            </button>
                            <div className="btn-group">
                                <button 
                                    className={`btn btn-sm ${showOnlyNew ? 'btn-primary' : 'btn-outline-primary'}`}
                                    onClick={() => setShowOnlyNew(!showOnlyNew)}
                                >
                                    {showOnlyNew ? 'Showing New Only' : 'Show All'}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="card-body">
                        {/* Exception Type Summary Cards */}
                        <div className="row mb-4">
                            {exceptionTypes.map(type => (
                                <div key={type} className="col-md-4 mb-3">
                                    <div className="card h-100">
                                        <div className="card-body">
                                            <h6 className="card-title d-flex justify-content-between">
                                                <span>{type}</span>
                                                <span className="badge bg-primary">{exceptions.filter(e => e.type === type).length}</span>
                                            </h6>
                                            <div className="small text-muted">
                                                New: <span className="text-primary">{exceptions.filter(e => e.isNew && e.type === type).length}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Exceptions Timeline */}
                        <div className="mb-4">
                            <h6 className="border-bottom pb-2">Exceptions Timeline</h6>
                            <div className="timeline-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                {exceptions.filter(e => !showOnlyNew || e.isNew).map((exception, index) => (
                                    <div 
                                        key={index} 
                                        className="position-relative mb-3 p-3 border rounded exception-item"
                                        onMouseEnter={() => setHoveredException(exception)}
                                        onMouseLeave={() => setHoveredException(null)}
                                    >
                                        <div className="d-flex justify-content-between align-items-start">
                                            <div>
                                                <span className={`badge ${getExceptionTypeBadgeClass(exception.type)} me-2`}>
                                                    {exception.type}
                                                </span>
                                                {exception.isNew && (
                                                    <span className="badge bg-warning text-dark me-2">New</span>
                                                )}
                                                <small className="text-muted">
                                                    {new Date(exception.timestamp).toLocaleString()}
                                                </small>
                                            </div>
                                            <button 
                                                className="btn btn-sm btn-outline-secondary"
                                                onClick={() => markExceptionAsReviewed(exception._id)}
                                                disabled={!exception.isNew}
                                            >
                                                {exception.isNew ? 'Mark as Reviewed' : 'Reviewed'}
                                            </button>
                                        </div>
                                        <div className="mt-2 text-truncate" style={{ maxWidth: '100%' }}>
                                            {exception.log}
                                        </div>
                                        
                                        {/* Exception Details Tooltip */}
                                        {hoveredException === exception && (
                                            <div 
                                                className="position-absolute bg-dark text-white p-3 rounded shadow-lg"
                                                style={{ 
                                                    zIndex: 1000,
                                                    top: '-100%',
                                                    left: '50%',
                                                    transform: 'translateX(-50%)',
                                                    minWidth: '300px',
                                                    maxWidth: '500px'
                                                }}
                                            >
                                                <pre className="mb-0" style={{ whiteSpace: 'pre-wrap', fontSize: '0.875rem' }}>
                                                    {exception.log}
                                                </pre>
                                                {exception.packageName && (
                                                    <div className="mt-2 pt-2 border-top">
                                                        <strong>Package:</strong> {exception.packageName}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Exception Stats */}
                        <div className="row">
                            <div className="col-md-6">
                                <div className="card">
                                    <div className="card-body">
                                        <h6 className="card-title">Exception Distribution</h6>
                                        <div style={{ height: '200px' }}>
                                            {exceptions.length > 0 ? (
                                                <Pie 
                                                    key={`pie-${exceptions.length}`}
                                                    data={getExceptionDistributionData()}
                                                    options={{
                                                        responsive: true,
                                                        maintainAspectRatio: false,
                                                        plugins: {
                                                            legend: {
                                                                position: 'right'
                                                            },
                                                            tooltip: {
                                                                callbacks: {
                                                                    label: (context) => {
                                                                        const label = context.label || '';
                                                                        const value = context.raw || 0;
                                                                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                                                        const percentage = ((value / total) * 100).toFixed(1);
                                                                        return `${label}: ${value} (${percentage}%)`;
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }}
                                                />
                                            ) : (
                                                <div className="text-center text-muted pt-5">
                                                    No exceptions found
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="card">
                                    <div className="card-body">
                                        <h6 className="card-title">Exception Trend</h6>
                                        <div style={{ height: '200px' }}>
                                            {exceptions.length > 0 ? (
                                                <Line 
                                                    key={`trend-${exceptions.length}`}
                                                    data={getExceptionTrendData()}
                                                    options={{
                                                        responsive: true,
                                                        maintainAspectRatio: false,
                                                        scales: {
                                                            y: {
                                                                beginAtZero: true,
                                                                title: {
                                                                    display: true,
                                                                    text: 'Number of Exceptions'
                                                                }
                                                            }
                                                        },
                                                        plugins: {
                                                            legend: {
                                                                position: 'top'
                                                            },
                                                            tooltip: {
                                                                mode: 'index',
                                                                intersect: false
                                                            }
                                                        }
                                                    }}
                                                />
                                            ) : (
                                                <div className="text-center text-muted pt-5">
                                                    No exceptions found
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

            {/* Add Save Permanently Modal */}
            {showSavePermanentModal && (
                <div className="modal-overlay">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <div className="modal-header">
                            <h4>Save Run Permanently</h4>
                            <button className="close-button" onClick={() => setShowSavePermanentModal(false)}>×</button>
                        </div>
                        <div className="modal-body">
                            <div className="mb-3">
                                <label htmlFor="permanentLabel" className="form-label">Label</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    id="permanentLabel"
                                    placeholder="e.g., my11circle-release-88"
                                    value={permanentLabel}
                                    onChange={(e) => setPermanentLabel(e.target.value)}
                                />
                                <small className="text-muted">
                                    Enter a descriptive label for this run. This run cannot be deleted without admin permission.
                                </small>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button 
                                className="btn btn-secondary"
                                onClick={() => setShowSavePermanentModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={savePermanently}
                                disabled={!permanentLabel.trim()}
                            >
                                Save Permanently
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default Dashboard;