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
    allowedDevices: [],
    description: ''
  });
  const [allDevices, setAllDevices] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  // Fetch all products on mount
  useEffect(() => {
    fetchProducts();
    fetchAllDevices();
  }, []);

  // Fetch products from API
  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${config.apiUrl}/api/products`);
      if (response.data.success) {
        setProducts(response.data.products);
        
        // Get current product from localStorage
        const currentProduct = localStorage.getItem('productName');
        
        // Find the product that matches the current product name
        if (currentProduct) {
          const matchingProduct = response.data.products.find(p => 
            p.id.toLowerCase() === currentProduct.toLowerCase() ||
            p.name?.toLowerCase() === currentProduct.toLowerCase()
          );
          
          if (matchingProduct) {
            setSelectedProduct(matchingProduct.id);
            fetchProductConfig(matchingProduct.id);
          }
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
        <div className="card-body">
          {message.text && (
            <div className={`alert alert-${message.type === 'success' ? 'success' : 'danger'} mb-3`}>
              {message.text}
            </div>
          )}
          
          {selectedProduct && (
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
              
              <div className="mb-3">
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
              
              <button 
                className="btn btn-primary"
                onClick={handleUpdateProductConfig}
                disabled={isLoading}
              >
                {isLoading ? 'Saving...' : 'Save Product Configuration'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductConfig; 