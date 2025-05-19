import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import config from '../config';
import './ConfigPanel.css';
import hljs from 'highlight.js/lib/core';
import json from 'highlight.js/lib/languages/json';
import 'highlight.js/styles/github.css';
import CodeMirror from '@uiw/react-codemirror';
import { json as jsonLanguage } from '@codemirror/lang-json';

// Register the languages you need
hljs.registerLanguage('json', json);

const ConfigPanel = ({ isOpen, onClose, selectedApp, productName }) => {
    // Add refs for the code blocks
    const jsonDisplayRef = useRef(null);
    
    // Configuration types
    const configTypes = [
        { 
            id: 'app_config', 
            name: 'App Configuration', 
            description: 'Configure app settings stored in individual config files in backend/src/config/apps/',
            icon: 'bi-phone'
        },
        { 
            id: 'product_config', 
            name: 'Product Configuration', 
            description: 'Configure product-specific settings for My11Circle or RummyCircle',
            icon: 'bi-gear-fill'
        },
        { 
            id: 'screen_config', 
            name: 'Screen Configuration', 
            description: 'Configure screen detection keywords and timeouts',
            icon: 'bi-display'
        },
        { 
            id: 'deeplink_config', 
            name: 'Deeplink Configuration', 
            description: 'Configure deeplinks for app navigation',
            icon: 'bi-link-45deg'
        },
        { 
            id: 'crash_config', 
            name: 'Crash Configuration', 
            description: 'Configure crash detection keywords',
            icon: 'bi-exclamation-triangle'
        },
        { 
            id: 'monkey_config', 
            name: 'Monkey Configuration', 
            description: 'Configure Android Monkey settings',
            icon: 'bi-gear'
        }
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
  "name": "My11Circle-stage",
  "packageName": "com.my11circle.android.stage",
  "activityName": "com.my11circle.android.stage/com.games24x7.coregame.common.deeplink.DeepLinkActivity",
  "processName": "com.my11circle",
  "description": "Staging version of My11Circle app",
  "product": "my11circle"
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

    // Helper function to apply syntax highlighting
    const applySyntaxHighlighting = () => {
        if (jsonDisplayRef.current) {
            hljs.highlightElement(jsonDisplayRef.current);
        }
    };

    // Handle CodeMirror value change
    const handleEditorChange = (value) => {
        setConfigToUpdate(value);
        setIsEditing(true);
    };

    // Helper function to fetch the current configuration
    const fetchCurrentConfig = async () => {
        // Use the productName passed as prop directly, fallback to localStorage
        const currentProduct = productName || localStorage.getItem('productName');
        
        // Get the app selection with product context if available
        let appToUse = selectedApp;
        
        console.log('ConfigPanel.fetchCurrentConfig starting with:', {
            currentProduct,
            selectedApp,
            productSpecificStorage: currentProduct ? 
                localStorage.getItem(`lastSelectedApp_${currentProduct}`) : 'N/A',
            genericStorage: localStorage.getItem('lastSelectedApp')
        });
        
        // FORCE app selection to respect product context if available
        if (currentProduct) {
            // First check if selectedApp matches product
            const appMatchesProduct = selectedApp?.toLowerCase().startsWith(currentProduct.toLowerCase());
            
            if (!appMatchesProduct) {
                console.log(`⚠️ Selected app ${selectedApp} doesn't match product ${currentProduct}`);
                
                // Try to get product-specific app from localStorage
                const productSpecificApp = localStorage.getItem(`lastSelectedApp_${currentProduct}`);
                
                if (productSpecificApp?.toLowerCase().startsWith(currentProduct.toLowerCase())) {
                    console.log(`Using product-specific app from localStorage: ${productSpecificApp}`);
                    appToUse = productSpecificApp;
                } else {
                    // If no valid app found, use the product name + "-prod" as fallback
                    appToUse = `${currentProduct.toLowerCase()}-prod`;
                    console.log(`Using fallback app: ${appToUse}`);
                }
            }
        } else if (!appToUse) {
            // No product context, fall back to generic app selection
            appToUse = localStorage.getItem('lastSelectedApp') || '';
        }
        
        if (!appToUse) {
            console.error('No valid app to use, cannot fetch configuration');
            return;
        }
        
        console.log('ConfigPanel using app:', appToUse, 'for product:', currentProduct);
        
        setIsLoading(true);
        try {
            let endpoint;
            let params = {};
            
            // Extract the product name from the app name (e.g., "my11circle-prod" → "my11circle")
            const productFromApp = currentProduct || appToUse.split('-')[0];
            console.log(`Using product name: ${productFromApp} derived from app: ${appToUse}`);
            
            // Use different endpoints based on config type
            if (activeConfigType === 'crash_config') {
                endpoint = `${config.apiUrl}/api/get-crash-config`;
                params = { product: productFromApp };
            } else if (activeConfigType === 'monkey_config') {
                endpoint = `${config.apiUrl}/api/get-monkey-config`;
                params = { product: productFromApp };
            } else if (activeConfigType === 'product_config') {
                // Use the new product configuration endpoint
                endpoint = `${config.apiUrl}/api/products/${productFromApp}`;
            } else {
                // For other config types, use the get-config endpoint
                endpoint = `${config.apiUrl}/api/get-config`;
                params = {
                    product: productFromApp,
                    configType: activeConfigType,
                    appName: appToUse
                };
            }
            
            const response = await axios.get(endpoint, params ? { params } : undefined);
            
            if (response.data.success) {
                // For product config, the response structure is different
                const configData = activeConfigType === 'product_config' ? response.data.config : response.data.config;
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
        // Use the productName passed as prop directly, fallback to localStorage
        const currentProduct = productName || localStorage.getItem('productName');
        
        // Get the app selection with product context if available
        let appToUse = selectedApp;
        
        if (currentProduct) {
            // First check if selectedApp matches product
            const appMatchesProduct = selectedApp?.toLowerCase().startsWith(currentProduct.toLowerCase());
            
            if (!appMatchesProduct) {
                // Try to get product-specific app from localStorage
                const productSpecificApp = localStorage.getItem(`lastSelectedApp_${currentProduct}`);
                
                if (productSpecificApp?.toLowerCase().startsWith(currentProduct.toLowerCase())) {
                    appToUse = productSpecificApp;
                } else {
                    // If no valid app found, use the product name + "-prod" as fallback
                    appToUse = `${currentProduct.toLowerCase()}-prod`;
                }
            }
        } else if (!appToUse) {
            // No product context, fall back to generic app selection
            appToUse = localStorage.getItem('lastSelectedApp') || '';
        }
        
        if (!appToUse || !configToUpdate) return;
        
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
            
            // Extract the product name from the app name
            const productFromApp = currentProduct || appToUse.split('-')[0];
            console.log(`Updating config for product: ${productFromApp} derived from app: ${appToUse}`);
            
            let endpoint;
            let requestData;
            let method = 'post';
            
            // Use different endpoints based on config type
            if (activeConfigType === 'crash_config') {
                endpoint = `${config.apiUrl}/api/update-crash-config`;
                requestData = { product: productFromApp, newConfig: configData };
            } else if (activeConfigType === 'monkey_config') {
                endpoint = `${config.apiUrl}/api/update-monkey-config`;
                requestData = { product: productFromApp, newConfig: configData };
            } else if (activeConfigType === 'product_config') {
                // Use the new product configuration endpoint
                endpoint = `${config.apiUrl}/api/products/${productFromApp}`;
                method = 'put';
                requestData = configData;
            } else {
                endpoint = `${config.apiUrl}/api/update-config`;
                requestData = {
                    product: productFromApp,
                    configType: activeConfigType,
                    appName: appToUse,
                    newConfig: configData
                };
            }
            
            const response = method === 'put' 
                ? await axios.put(endpoint, requestData)
                : await axios.post(endpoint, requestData);
            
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

    // Apply syntax highlighting when configuration changes
    useEffect(() => {
        applySyntaxHighlighting();
    }, [currentConfig]);

    // Effect to fetch the current configuration when the config type or selected app changes
    // Ensure the app selection is properly synced with the product context
    const ensureProductAppMatch = () => {
        const currentProduct = productName || localStorage.getItem('productName');
        console.log('ConfigPanel checking product match:', { 
            currentProduct,
            selectedApp,
            lastSelectedApp: localStorage.getItem('lastSelectedApp'),
            productSpecificApp: currentProduct ? localStorage.getItem(`lastSelectedApp_${currentProduct}`) : null
        });
        
        // If there's a product-specific app for this product, use it directly
        if (currentProduct && !selectedApp) {
            const productSpecificApp = localStorage.getItem(`lastSelectedApp_${currentProduct}`);
            if (productSpecificApp) {
                console.log(`ConfigPanel: Using product-specific app: ${productSpecificApp}`);
                return productSpecificApp;
            }
        }
        
        return selectedApp || localStorage.getItem('lastSelectedApp');
    };
    
    useEffect(() => {
        if (isOpen) {
            // Check product match first
            const appToUse = ensureProductAppMatch();
            if (appToUse) {
                fetchCurrentConfig();
            }
        }
    }, [activeConfigType, selectedApp, productName, isOpen]);

    if (!isOpen) return null;

    return (
        <div className="config-panel-overlay">
            <div className="config-panel-container">
                <div className="config-panel-header">
                    <h2><i className="bi bi-gear-fill me-2"></i>Configuration Manager</h2>
                    <button className="close-button" onClick={onClose}>×</button>
                </div>
                
                <div className="config-panel-content">
                    <div className="config-types-sidebar">
                        <h3><i className="bi bi-list-check me-2"></i>Configuration Types</h3>
                        <ul>
                            {configTypes.map(type => (
                                <li 
                                    key={type.id}
                                    className={activeConfigType === type.id ? 'active' : ''}
                                    onClick={() => handleConfigTypeChange(type.id)}
                                >
                                    <div className="d-flex align-items-center">
                                        <i className={`bi ${type.icon} me-2`}></i>
                                        <span>{type.name}</span>
                                    </div>
                                    <p className="config-type-description">{type.description}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                    
                    <div className="config-editor">
                        <div className="d-flex align-items-center mb-3">
                            <i className={`bi ${configTypes.find(t => t.id === activeConfigType)?.icon} me-2 fs-4`}></i>
                            <h3 className="mb-0">{configTypes.find(t => t.id === activeConfigType)?.name || 'Configuration'}</h3>
                        </div>
                        
                        <div className="d-flex align-items-center mb-4">
                            <span className="badge bg-primary me-2">App</span>
                            <p className="mb-0">
                                {(() => {
                                    // Use the productName passed as prop directly, fallback to localStorage
                                    const currentProduct = productName || localStorage.getItem('productName');
                                    
                                    // If we have a product context, only show product-specific app
                                    if (currentProduct) {
                                        // Try to get product-specific app first
                                        const productSpecificApp = localStorage.getItem(`lastSelectedApp_${currentProduct}`);
                                        if (productSpecificApp?.toLowerCase().startsWith(currentProduct.toLowerCase())) {
                                            return productSpecificApp;
                                        }
                                        // Fall back to default product-specific app
                                        return `${currentProduct.toLowerCase()}-prod`;
                                    }
                                    
                                    // If no product context, show selected app or fallback
                                    return selectedApp || localStorage.getItem('lastSelectedApp') || 'No app selected';
                                })()}
                            </p>
                        </div>
                        
                        {updateStatus.message && (
                            <div className={`alert ${updateStatus.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
                                <i className={`bi ${updateStatus.type === 'success' ? 'bi-check-circle' : 'bi-exclamation-triangle'} me-2`}></i>
                                {updateStatus.message}
                            </div>
                        )}
                        
                        <div className="config-sections">
                            <div className="current-config">
                                <div className="d-flex align-items-center mb-3">
                                    <i className="bi bi-code-square me-2"></i>
                                    <h4 className="mb-0">Current Configuration</h4>
                                </div>
                                
                                {isLoading ? (
                                    <div className="text-center p-4">
                                        <div className="spinner-border text-primary" role="status">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                        <p className="mt-2 text-muted">Loading configuration...</p>
                                    </div>
                                ) : (
                                    <div className="json-container">
                                        <pre className="config-json">
                                            <code ref={jsonDisplayRef} className="language-json">
                                                {currentConfig || 'No configuration found for this app.'}
                                            </code>
                                        </pre>
                                    </div>
                                )}
                            </div>
                            
                            <div className="config-update">
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <div className="d-flex align-items-center">
                                        <i className="bi bi-pencil-square me-2"></i>
                                        <h4 className="mb-0">Update Configuration</h4>
                                    </div>
                                    <button 
                                        className="btn btn-sm btn-outline-secondary"
                                        onClick={loadSampleConfig}
                                    >
                                        <i className="bi bi-file-earmark-code me-1"></i>
                                        Load Sample
                                    </button>
                                </div>
                                
                                <div className="json-editor-container">
                                    <CodeMirror
                                        value={configToUpdate}
                                        height="300px"
                                        extensions={[jsonLanguage()]}
                                        onChange={handleEditorChange}
                                        theme="light"
                                        placeholder={`Enter new ${activeConfigType} configuration as JSON...`}
                                        className="json-editor"
                                    />
                                </div>
                                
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
                                        ) : (
                                            <>
                                                <i className="bi bi-cloud-upload me-2"></i>
                                                Update Configuration
                                            </>
                                        )}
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