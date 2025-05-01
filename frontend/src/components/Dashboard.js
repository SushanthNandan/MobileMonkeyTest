import React, { useEffect, useState } from 'react';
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
} from 'chart.js';
import { Line } from 'react-chartjs-2';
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
    Legend
);

function Dashboard() {
    const [data, setData] = useState([]);
    const [hoveredScreenshot, setHoveredScreenshot] = useState(null);
    const [directories, setDirectories] = useState([]); // List of directories
    const [selectedDirectory, setSelectedDirectory] = useState('dynamic_path'); // Selected directory
    const [isLoading, setIsLoading] = useState(false); // Loading state for AI summary
    const [aiSummary, setAISummary] = useState(''); // AI summary text
    const [showOverlay, setShowOverlay] = useState(false); // Overlay visibility

    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await axios.get(`${config.apiUrl}/api/runs`, {
                    params: { runId: selectedDirectory }, // Pass selectedDirectory as runId
                });
                console.log('Dashboard logs: Fetched data:', response.data);
                setData(response.data);
            } catch (error) {
                console.error('Dashboard logs: Failed to fetch data:', error);
            }
        };

        const fetchDirectories = async () => {
            try {
                const response = await axios.get(`${config.apiUrl}/api/directories`);
                console.log('Fetched directories:', response.data);
                setDirectories(response.data);
            } catch (error) {
                console.error('Failed to fetch directories:', error);
            }
        };

        if (selectedDirectory !== 'dynamic_path') {
            fetchData(); // Fetch data only when a directory is selected
        }
        fetchDirectories();
    }, [selectedDirectory]);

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

    const handleDirectoryChange = (event) => {
        setSelectedDirectory(event.target.value);
    };

    const chartData = {
        labels: data.map((item) => new Date(item.timestamp).toLocaleTimeString()),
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

    const chartOptions = {
        responsive: true,
        plugins: {
            tooltip: {
                callbacks: {
                    label: (tooltipItem) => {
                        const index = tooltipItem.dataIndex;
                        let screenshotPath = data[index]?.screenshotPath;

                        // Replace 'dynamic_path' with the selected directory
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
            x: {
                title: {
                    display: true,
                    text: 'Time',
                },
            },
            y: {
                title: {
                    display: true,
                    text: 'Usage',
                },
            },
        },
        onHover: (event, chartElement) => {
            if (!chartElement.length) {
                setHoveredScreenshot(null);
            }
        },
    };

    return (
        <>
            <Navbar />
            <div className="container mt-5">
                <h1 className="text-center mb-4">Smart Monkey Dashboard</h1>
                <h3 className="mb-3">Select Directory</h3>
                <select
                    className="form-select mb-4"
                    value={selectedDirectory}
                    onChange={handleDirectoryChange}
                >
                    <option value="dynamic_path" disabled>
                        Select a directory
                    </option>
                    {directories.map((dir, index) => (
                        <option key={index} value={dir}>
                            {dir}
                        </option>
                    ))}
                </select>
                <h3 className="mb-3">Performance Chart</h3>
                <div className="chart-container mb-5">
                    <Line key={data.length} data={chartData} options={chartOptions} />
                </div>
                {hoveredScreenshot && (
                    <div className="text-center mb-5">
                        <h5>Hovered Screenshot</h5>
                        <img
                            src={hoveredScreenshot} // Updated screenshot path
                            alt="Hovered Screenshot"
                            className="img-fluid rounded shadow"
                            style={{ maxWidth: '400px' }}
                        />
                    </div> 
                )}

                 {/* AI Summary Button */}
            <div className="text-center mt-4">
                <button
                    className="btn btn-primary"
                    onClick={handleAISummary}
                    disabled={isLoading || selectedDirectory === 'dynamic_path'}
                >
                    {isLoading ? 'Generating AI Summary...' : 'View AI Summary'}
                </button>
            </div>

            {/* AI Summary Overlay */}
            {showOverlay && (
                <div className="overlay">
                    <div className="overlay-content">
                        <h5>AI Summary</h5>
                        <pre>{aiSummary || 'No summary available.'}</pre> {/* Use <pre> for formatted text */}
                        <button className="btn btn-secondary" onClick={handleCloseOverlay}>
                            Close
                        </button>
                    </div>
                </div>
            )}
                <h3 className="mb-3">Real-Time Data</h3>
                <table className="table table-striped table-bordered">
                    <thead className="thead-dark">
                        <tr>
                            <th>Timestamp</th>
                            <th>CPU</th>
                            <th>Memory</th>
                            <th>Frame Rate</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((item, index) => (
                            <tr key={index}>
                                <td>{item.timestamp}</td>
                                <td>{item.cpu}</td>
                                <td>{item.memory}</td>
                                <td>{item.frameRate}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}

export default Dashboard;