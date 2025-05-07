import React, { useState, useEffect } from 'react';
import axios from 'axios';
import config from '../config';
import './ConfigPanel.css';

const ConfigPanel = ({ isOpen, onClose, selectedApp }) => {
    // Configuration types
    const configTypes = [
        { id: 'app_config', name: 'App Configuration', description: 'Configure app settings such as package name and activity' },
        { id: 'screen_config', name: 'Screen Configuration', description: 'Configure screen detection keywords and timeouts' },
        { id: 'deeplink_config', name: 'Deeplink Configuration', description: 'Configure deeplinks for app navigation' },
        { id: 'crash_config', name: 'Crash Configuration', description: 'Configure crash detection keywords' },
        { id: 'monkey_config', name: 'Monkey Configuration', description: 'Configure Android Monkey settings' }
    ];

    const [activeConfigType, setActiveConfigType] = useState('app_config');
    const [currentConfig, setCurrentConfig] = useState(null);
    const [configToUpdate, setConfigToUpdate] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [updateStatus, setUpdateStatus] = useState({ message: '', type: '' });
    const [isEditing, setIsEditing] = useState(false);

    // Sample configurations for reference
    const sampleConfigs = {
        app_config: `{
  "appName": "My11Circle",
  "packageName": "com.my11circle.android.stage",
  "activityName": "com.my11circle.android.stage/com.games24x7.coregame.common.deeplink.DeepLinkActivity",
  "processName": "com.my11circle."
}`,
        screen_config: `{
  "GameScreen": {
    "keywords": ["Game Started"],
    "timeout": 90
  }
}`,
        deeplink_config: `{
  "deeplinks": [
    "https://www.my11circle.com/lobby/"
  ]
}`,
        crash_config: `[
  "RELAUNCH", 
  "Something went wrong", 
  "FATAL EXCEPTION"
]`,
        monkey_config: `{
  "seed": "1",
  "throttle": "5000",
  "event-count": "10000",
  "pct-syskeys": "2",
  "pct-touch": "25",
  "pct-majornav": "2",
  "pct-motion": "2",
  "pct-trackball": "25",
  "pct-nav": "2",
  "pct-anyevent": "25",
  "pct-appswitch": "2"
}`
    };

    // Helper function to get API endpoint based on config type
    const getApiEndpoint = (configType) => {
        if (configType === 'crash_config') {
            return `${config.apiUrl}/api/update-crash-config`;
        }else if (configType === 'monkey_config') {
            return `${config.apiUrl}/api/update-monkey-config`;
        }
        return `${config.apiUrl}/api/update-config`;
    };

    // Helper function to prettify JSON
    const prettifyJson = (json) => {
        try {
            if (typeof json === 'string') {
                json = JSON.parse(json);
            }
            return JSON.stringify(json, null, 2);
        } catch (error) {
            console.error('Error prettifying JSON:', error);
            return json;
        }
    };

    // Helper function to fetch the current configuration
    const fetchCurrentConfig = async () => {
        if (!selectedApp) return;
        
        setIsLoading(true);
        try {
            let endpoint = `${config.apiUrl}/api/get-config`;
            
            // Special endpoint for crash config
            if (activeConfigType === 'crash_config') {
                endpoint = `${config.apiUrl}/api/get-crash-config`;
            } else if (activeConfigType === 'monkey_config') {
                endpoint = `${config.apiUrl}/api/get-monkey-config`;
            }
            
            const response = await axios.get(endpoint, {
                params: { 
                    product: selectedApp,
                    configType: activeConfigType === 'crash_config' || activeConfigType === 'monkey_config' ? undefined : activeConfigType
                }
            });
            
            if (response.data.success) {
                const configData = response.data.config;
                setCurrentConfig(prettifyJson(configData));
                
                // Initialize the config to update with the current config
                if (!isEditing) {
                    setConfigToUpdate(prettifyJson(configData));
                }
            } else {
                setUpdateStatus({
                    message: `Failed to fetch ${activeConfigType}: ${response.data.error || 'Unknown error'}`,
                    type: 'error'
                });
            }
        } catch (error) {
            console.error(`Error fetching ${activeConfigType}:`, error);
            setUpdateStatus({
                message: `Error fetching ${activeConfigType}: ${error.message}`,
                type: 'error'
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Handle config type change
    const handleConfigTypeChange = (configType) => {
        setActiveConfigType(configType);
        setUpdateStatus({ message: '', type: '' });
        setIsEditing(false);
    };

    // Handle updating the configuration
    const handleUpdateConfig = async () => {
        if (!selectedApp || !configToUpdate) return;
        
        setIsLoading(true);
        try {
            let configData;
            try {
                configData = JSON.parse(configToUpdate);
            } catch (error) {
                setUpdateStatus({
                    message: 'Invalid JSON format. Please check your input.',
                    type: 'error'
                });
                setIsLoading(false);
                return;
            }
            
            const endpoint = getApiEndpoint(activeConfigType);
            
            // Prepare request data based on config type
            let requestData = {
                product: selectedApp
            };
            
            if (activeConfigType === 'crash_config' || activeConfigType === 'monkey_config') {
                requestData.newConfig = configData;
            } else {
                requestData.configType = activeConfigType;
                requestData.newConfig = configData;
            }
            
            const response = await axios.post(endpoint, requestData);
            
            if (response.data.success) {
                setUpdateStatus({
                    message: `${activeConfigType} updated successfully!`,
                    type: 'success'
                });
                fetchCurrentConfig(); // Refresh current config
                setIsEditing(false);
            } else {
                setUpdateStatus({
                    message: `Failed to update ${activeConfigType}: ${response.data.error || 'Unknown error'}`,
                    type: 'error'
                });
            }
        } catch (error) {
            console.error(`Error updating ${activeConfigType}:`, error);
            setUpdateStatus({
                message: `Error updating ${activeConfigType}: ${error.message}`,
                type: 'error'
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Load sample configuration
    const loadSampleConfig = () => {
        setConfigToUpdate(sampleConfigs[activeConfigType] || '');
        setIsEditing(true);
    };

    // Effect to fetch the current configuration when the config type or selected app changes
    useEffect(() => {
        if (isOpen && selectedApp) {
            fetchCurrentConfig();
        }
    }, [activeConfigType, selectedApp, isOpen]);

    if (!isOpen) return null;

    return (
        <div className="config-panel-overlay">
            <div className="config-panel-container">
                <div className="config-panel-header">
                    <h2>Configuration Panel</h2>
                    <button className="close-button" onClick={onClose}>×</button>
                </div>
                
                <div className="config-panel-content">
                    <div className="config-types-sidebar">
                        <h3>Configuration Types</h3>
                        <ul>
                            {configTypes.map(type => (
                                <li 
                                    key={type.id}
                                    className={activeConfigType === type.id ? 'active' : ''}
                                    onClick={() => handleConfigTypeChange(type.id)}
                                >
                                    <span>{type.name}</span>
                                    <p className="config-type-description">{type.description}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                    
                    <div className="config-editor">
                        <h3>{configTypes.find(t => t.id === activeConfigType)?.name || 'Configuration'}</h3>
                        <p>Selected App: <strong>{selectedApp}</strong></p>
                        
                        {updateStatus.message && (
                            <div className={`alert ${updateStatus.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
                                {updateStatus.message}
                            </div>
                        )}
                        
                        <div className="config-sections">
                            <div className="current-config">
                                <h4>Current Configuration</h4>
                                {isLoading ? (
                                    <div className="text-center">
                                        <div className="spinner-border" role="status">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                    </div>
                                ) : (
                                    <pre className="config-json">
                                        {currentConfig || 'No configuration found'}
                                    </pre>
                                )}
                            </div>
                            
                            <div className="config-update">
                                <div className="d-flex justify-content-between align-items-center mb-2">
                                    <h4>Update Configuration</h4>
                                    <button 
                                        className="btn btn-sm btn-outline-secondary" 
                                        onClick={loadSampleConfig}
                                    >
                                        Load Sample
                                    </button>
                                </div>
                                <textarea
                                    className="form-control config-textarea"
                                    value={configToUpdate}
                                    onChange={(e) => {
                                        setConfigToUpdate(e.target.value);
                                        setIsEditing(true);
                                    }}
                                    rows={12}
                                    placeholder={`Enter new ${activeConfigType} configuration as JSON...`}
                                ></textarea>
                                
                                <div className="d-flex justify-content-end mt-3">
                                    <button 
                                        className="btn btn-primary" 
                                        onClick={handleUpdateConfig}
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                                Updating...
                                            </>
                                        ) : 'Update Configuration'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConfigPanel; 