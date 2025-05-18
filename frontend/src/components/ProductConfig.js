import React, { useState, useEffect } from 'react';
import axios from 'axios';
import config from '../config';
import 'bootstrap/dist/css/bootstrap.min.css';
import './ProductConfig.css';

const ProductConfig = () => {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productConfig, setProductConfig] = useState({
    name: '',
    allowedApps: [],
    allowedDevices: [],
    description: ''
  });
  const [monkeyConfig, setMonkeyConfig] = useState({});
  const [monkeyConfigFields, setMonkeyConfigFields] = useState([]);
  const [allApps, setAllApps] = useState([]);
  const [allDevices, setAllDevices] = useState([]);
  const [newProductName, setNewProductName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [activeTab, setActiveTab] = useState('product');

  // Fetch all products on mount
  useEffect(() => {
    fetchProducts();
    fetchAllApps();
    fetchAllDevices();
  }, []);

  // Fetch products from API
  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${config.apiUrl}/api/products`);
      if (response.data.success) {
        setProducts(response.data.products);
        if (response.data.products.length > 0) {
          setSelectedProduct(response.data.products[0].id);
          fetchProductConfig(response.data.products[0].id);
        }
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      setMessage({
        text: 'Failed to fetch products: ' + error.message,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch all apps
  const fetchAllApps = async () => {
    try {
      const response = await axios.get(`${config.apiUrl}/api/config/apps`);
      if (response.data.success) {
        setAllApps(Object.keys(response.data.configs));
      }
    } catch (error) {
      console.error('Error fetching apps:', error);
    }
  };

  // Fetch all devices
  const fetchAllDevices = async () => {
    try {
      const response = await axios.get(`${config.apiUrl}/api/monkey/devices`);
      if (response.data.success) {
        setAllDevices(response.data.devices);
      }
    } catch (error) {
      console.error('Error fetching devices:', error);
    }
  };

  // Fetch product configuration
  const fetchProductConfig = async (productId) => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${config.apiUrl}/api/products/${productId}`);
      if (response.data.success) {
        setProductConfig(response.data.config);
        fetchMonkeyConfig(productId);
      }
    } catch (error) {
      console.error(`Error fetching product config for ${productId}:`, error);
      setMessage({
        text: `Failed to fetch product config: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch monkey configuration
  const fetchMonkeyConfig = async (productId) => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${config.apiUrl}/api/products/${productId}/monkey-config`);
      if (response.data.success) {
        setMonkeyConfig(response.data.config);
        
        // Extract fields from monkey config for editing
        const fields = Object.entries(response.data.config).map(([key, value]) => ({
          name: key,
          value: value
        }));
        setMonkeyConfigFields(fields);
      }
    } catch (error) {
      console.error(`Error fetching monkey config for ${productId}:`, error);
      setMessage({
        text: `Failed to fetch monkey config: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle product selection
  const handleProductChange = (e) => {
    const productId = e.target.value;
    setSelectedProduct(productId);
    fetchProductConfig(productId);
  };

  // Update product configuration
  const handleUpdateProductConfig = async () => {
    try {
      setIsLoading(true);
      const response = await axios.put(`${config.apiUrl}/api/products/${selectedProduct}`, productConfig);
      if (response.data.success) {
        setMessage({
          text: 'Product configuration updated successfully',
          type: 'success'
        });
      }
    } catch (error) {
      console.error('Error updating product config:', error);
      setMessage({
        text: `Failed to update product config: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Update monkey configuration
  const handleUpdateMonkeyConfig = async () => {
    try {
      setIsLoading(true);
      
      // Convert fields back to an object
      const configObj = {};
      monkeyConfigFields.forEach(field => {
        configObj[field.name] = field.value;
      });
      
      const response = await axios.put(
        `${config.apiUrl}/api/products/${selectedProduct}/monkey-config`,
        configObj
      );
      
      if (response.data.success) {
        setMessage({
          text: 'Monkey configuration updated successfully',
          type: 'success'
        });
      }
    } catch (error) {
      console.error('Error updating monkey config:', error);
      setMessage({
        text: `Failed to update monkey config: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Create new product
  const handleCreateProduct = async () => {
    if (!newProductName.trim()) {
      setMessage({
        text: 'Product name is required',
        type: 'error'
      });
      return;
    }
    
    try {
      setIsLoading(true);
      const response = await axios.put(
        `${config.apiUrl}/api/products/${newProductName.toLowerCase()}`,
        {
          name: newProductName,
          allowedApps: [],
          allowedDevices: [],
          description: `Configuration for ${newProductName}`
        }
      );
      
      if (response.data.success) {
        setMessage({
          text: `Product "${newProductName}" created successfully`,
          type: 'success'
        });
        fetchProducts();
        setNewProductName('');
      }
    } catch (error) {
      console.error('Error creating product:', error);
      setMessage({
        text: `Failed to create product: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle checkbox changes for allowed apps
  const handleAppCheckboxChange = (app) => {
    const updatedAllowedApps = [...productConfig.allowedApps];
    
    if (updatedAllowedApps.includes(app)) {
      // Remove the app if it's already allowed
      const index = updatedAllowedApps.indexOf(app);
      updatedAllowedApps.splice(index, 1);
    } else {
      // Add the app if it's not allowed yet
      updatedAllowedApps.push(app);
    }
    
    setProductConfig({
      ...productConfig,
      allowedApps: updatedAllowedApps
    });
  };
  
  // Handle checkbox changes for allowed devices
  const handleDeviceCheckboxChange = (device) => {
    const updatedAllowedDevices = [...productConfig.allowedDevices];
    
    if (updatedAllowedDevices.includes(device)) {
      // Remove the device if it's already allowed
      const index = updatedAllowedDevices.indexOf(device);
      updatedAllowedDevices.splice(index, 1);
    } else {
      // Add the device if it's not allowed yet
      updatedAllowedDevices.push(device);
    }
    
    setProductConfig({
      ...productConfig,
      allowedDevices: updatedAllowedDevices
    });
  };

  // Handle changes to monkey config fields
  const handleMonkeyConfigChange = (index, value) => {
    const updatedFields = [...monkeyConfigFields];
    updatedFields[index].value = value;
    setMonkeyConfigFields(updatedFields);
  };

  // Add a new field to monkey config
  const handleAddMonkeyConfigField = () => {
    setMonkeyConfigFields([
      ...monkeyConfigFields,
      { name: '', value: '' }
    ]);
  };

  // Remove a field from monkey config
  const handleRemoveMonkeyConfigField = (index) => {
    const updatedFields = [...monkeyConfigFields];
    updatedFields.splice(index, 1);
    setMonkeyConfigFields(updatedFields);
  };

  // Handle monkey config field name change
  const handleMonkeyConfigNameChange = (index, name) => {
    const updatedFields = [...monkeyConfigFields];
    updatedFields[index].name = name;
    setMonkeyConfigFields(updatedFields);
  };

  // Clear message after 5 seconds
  useEffect(() => {
    if (message.text) {
      const timer = setTimeout(() => {
        setMessage({ text: '', type: '' });
      }, 5000);
      
      return () => clearTimeout(timer);
    }
  }, [message]);

  return (
    <div className="container mt-4">
      <h1 className="mb-4">Product Configuration</h1>
      
      <div className="card mb-4">
        <div className="card-header">
          <ul className="nav nav-tabs card-header-tabs">
            <li className="nav-item">
              <button 
                className={`nav-link ${activeTab === 'product' ? 'active' : ''}`}
                onClick={() => setActiveTab('product')}
              >
                Product Settings
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-link ${activeTab === 'monkey' ? 'active' : ''}`}
                onClick={() => setActiveTab('monkey')}
                disabled={!selectedProduct}
              >
                Monkey Configuration
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-link ${activeTab === 'new' ? 'active' : ''}`}
                onClick={() => setActiveTab('new')}
              >
                Create New Product
              </button>
            </li>
          </ul>
        </div>
        
        <div className="card-body">
          {message.text && (
            <div className={`alert alert-${message.type === 'success' ? 'success' : 'danger'} mb-3`}>
              {message.text}
            </div>
          )}
          
          {/* Product Selection */}
          {selectedProduct && (
            <div className="mb-4">
              <label htmlFor="productSelect" className="form-label">Select Product</label>
              <select 
                id="productSelect" 
                className="form-select"
                value={selectedProduct}
                onChange={handleProductChange}
                disabled={isLoading}
              >
                {products.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.name || product.id}
                  </option>
                ))}
              </select>
            </div>
          )}
          
          {/* Product Configuration Tab */}
          {activeTab === 'product' && selectedProduct && (
            <div>
              <h3 className="mb-3">Product Configuration</h3>
              
              <div className="mb-3">
                <label htmlFor="productName" className="form-label">Product Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  id="productName"
                  value={productConfig.name || ''}
                  onChange={(e) => setProductConfig({...productConfig, name: e.target.value})}
                  disabled={isLoading}
                />
              </div>
              
              <div className="mb-3">
                <label htmlFor="productDescription" className="form-label">Description</label>
                <textarea 
                  className="form-control" 
                  id="productDescription"
                  value={productConfig.description || ''}
                  onChange={(e) => setProductConfig({...productConfig, description: e.target.value})}
                  disabled={isLoading}
                  rows="2"
                />
              </div>
              
              <div className="row mb-3">
                <div className="col-md-6">
                  <h4>Allowed Apps</h4>
                  <div className="card p-3" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    {allApps.length === 0 ? (
                      <p className="text-muted">No apps available</p>
                    ) : (
                      <ul className="list-group">
                        {allApps.map(app => (
                          <li key={app} className="list-group-item">
                            <div className="form-check">
                              <input 
                                className="form-check-input" 
                                type="checkbox" 
                                id={`app-${app}`}
                                checked={productConfig.allowedApps?.includes(app) || false}
                                onChange={() => handleAppCheckboxChange(app)}
                                disabled={isLoading}
                              />
                              <label className="form-check-label" htmlFor={`app-${app}`}>
                                {app}
                              </label>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                
                <div className="col-md-6">
                  <h4>Allowed Devices</h4>
                  <div className="card p-3" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    {allDevices.length === 0 ? (
                      <p className="text-muted">No devices connected</p>
                    ) : (
                      <ul className="list-group">
                        {allDevices.map(device => (
                          <li key={device} className="list-group-item">
                            <div className="form-check">
                              <input 
                                className="form-check-input" 
                                type="checkbox" 
                                id={`device-${device}`}
                                checked={productConfig.allowedDevices?.includes(device) || false}
                                onChange={() => handleDeviceCheckboxChange(device)}
                                disabled={isLoading}
                              />
                              <label className="form-check-label" htmlFor={`device-${device}`}>
                                {device}
                              </label>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
              
              <button 
                className="btn btn-primary"
                onClick={handleUpdateProductConfig}
                disabled={isLoading}
              >
                {isLoading ? 'Saving...' : 'Save Product Configuration'}
              </button>
            </div>
          )}
          
          {/* Monkey Configuration Tab */}
          {activeTab === 'monkey' && selectedProduct && (
            <div>
              <h3 className="mb-3">Monkey Configuration for {productConfig.name}</h3>
              
              <div className="table-responsive mb-3">
                <table className="table table-bordered">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: '40%' }}>Parameter</th>
                      <th style={{ width: '50%' }}>Value</th>
                      <th style={{ width: '10%' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monkeyConfigFields.map((field, index) => (
                      <tr key={index}>
                        <td>
                          <input 
                            type="text" 
                            className="form-control"
                            value={field.name}
                            onChange={(e) => handleMonkeyConfigNameChange(index, e.target.value)}
                            placeholder="Parameter name"
                          />
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-control"
                            value={field.value}
                            onChange={(e) => handleMonkeyConfigChange(index, e.target.value)}
                            placeholder="Value"
                          />
                        </td>
                        <td>
                          <button 
                            className="btn btn-sm btn-danger"
                            onClick={() => handleRemoveMonkeyConfigField(index)}
                            title="Remove field"
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="mb-3">
                <button 
                  className="btn btn-outline-primary"
                  onClick={handleAddMonkeyConfigField}
                >
                  <i className="bi bi-plus-circle me-1"></i> Add Parameter
                </button>
              </div>
              
              <div className="alert alert-info">
                <h5>Monkey Parameters Guide</h5>
                <p className="mb-0">Common parameters:</p>
                <ul className="mb-0">
                  <li><strong>seed</strong>: Random number seed (e.g., "1")</li>
                  <li><strong>throttle</strong>: Delay between events in ms (e.g., "200")</li>
                  <li><strong>event-count</strong>: Number of events to generate (e.g., "50000")</li>
                  <li><strong>pct-touch</strong>: Percentage of touch events (e.g., "60")</li>
                  <li><strong>pct-motion</strong>: Percentage of motion events (e.g., "5")</li>
                  <li><strong>pct-nav</strong>: Percentage of navigation events (e.g., "10")</li>
                </ul>
              </div>
              
              <button 
                className="btn btn-primary"
                onClick={handleUpdateMonkeyConfig}
                disabled={isLoading}
              >
                {isLoading ? 'Saving...' : 'Save Monkey Configuration'}
              </button>
            </div>
          )}
          
          {/* Create New Product Tab */}
          {activeTab === 'new' && (
            <div>
              <h3 className="mb-3">Create New Product</h3>
              
              <div className="mb-3">
                <label htmlFor="newProductName" className="form-label">Product Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  id="newProductName"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="Enter product name (e.g., my11circle, rummycircle)"
                  disabled={isLoading}
                />
                <div className="form-text">
                  The product name will be used as the identifier in configuration files.
                </div>
              </div>
              
              <button 
                className="btn btn-success"
                onClick={handleCreateProduct}
                disabled={isLoading || !newProductName.trim()}
              >
                {isLoading ? 'Creating...' : 'Create Product'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductConfig; 