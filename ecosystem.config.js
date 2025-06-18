module.exports = {
  apps: [
    // My11Circle Dashboard
    {
      name: 'my11circle-backend',
      script: 'backend/server.js',
      watch: false,
      env: {
        PORT: 5001,
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://192.168.100.38:3003',
        INSTANCE_NAME: 'My11Circle Smart Monkey',
        MONGODB_URI: 'mongodb://localhost:27017',
        DB_NAME: 'smart-monkey-my11circle',
        PRODUCT: 'my11circle',
        API_BASE_URL: 'http://192.168.100.38:5001'
      }
    },
    {
      name: 'my11circle-frontend',
      script: 'node_modules/react-scripts/scripts/start.js',
      cwd: 'frontend',
      watch: false,
      env: {
        PORT: 3003,
        NODE_ENV: 'production',
        REACT_APP_API_URL: 'http://192.168.100.38:5001',
        REACT_APP_STATIC_URL: 'http://192.168.100.38:3003',
        REACT_APP_INSTANCE_NAME: 'My11Circle Smart Monkey'
      }
    },
    
    // RummyCircle Dashboard
    {
      name: 'rummycircle-backend',
      script: 'backend/server.js',
      watch: false,
      env: {
        PORT: 5002,
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://192.168.100.38:3002',
        INSTANCE_NAME: 'RummyCircle Smart Monkey',
        MONGODB_URI: 'mongodb://localhost:27017',
        DB_NAME: 'smart-monkey-rummycircle',
        PRODUCT: 'rummycircle',
        API_BASE_URL: 'http://192.168.100.38:5002'
      }
    },
    {
      name: 'rummycircle-frontend',
      script: 'node_modules/react-scripts/scripts/start.js',
      cwd: 'frontend',
      watch: false,
      env: {
        PORT: 3002,
        NODE_ENV: 'production',
        REACT_APP_API_URL: 'http://192.168.100.38:5002',
        REACT_APP_STATIC_URL: 'http://192.168.100.38:3002',
        REACT_APP_INSTANCE_NAME: 'RummyCircle Smart Monkey'
      }
    },
    
  ]
}; 