module.exports = {
  apps: [
    // Instance 1
    {
      name: 'smart-monkey-backend-1',
      cwd: './backend',
      script: 'server.js',
      env_development: {
        NODE_ENV: 'development',
        PORT: 5002,
        FRONTEND_URL: 'http://localhost:3001',
        INSTANCE_NAME: 'Dashboard 1',
        MONGODB_URI: 'mongodb://localhost:27017',
        REACT_APP_API_URL: 'http://localhost:5002',
        DB_NAME: 'smart-monkey-5002'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5002,
        FRONTEND_URL: 'http://localhost:3001',
        INSTANCE_NAME: 'Dashboard 1',
        MONGODB_URI: 'mongodb://localhost:27017',
        REACT_APP_API_URL: 'http://localhost:5002',
        DB_NAME: 'smart-monkey-5002'
      }
    },
    {
      name: 'smart-monkey-frontend-1',
      cwd: './frontend',
      script: 'npm',
      args: 'start',
      env_development: {
        NODE_ENV: 'development',
        PORT: 3001,
        REACT_APP_API_URL: 'http://localhost:5002',
        REACT_APP_INSTANCE_NAME: 'Dashboard 1'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
        REACT_APP_API_URL: 'http://localhost:5002',
        REACT_APP_INSTANCE_NAME: 'Dashboard 1'
      }
    }
  ]
}; 