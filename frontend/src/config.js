const config = {
    apiUrl: process.env.REACT_APP_API_URL || 'http://localhost:5001',
    staticUrl: process.env.REACT_APP_STATIC_URL || 'http://localhost:3002',
    instanceName: process.env.REACT_APP_INSTANCE_NAME || 'Smart Monkey'
};

export default config;
