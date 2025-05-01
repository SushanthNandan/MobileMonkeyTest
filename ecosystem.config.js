module.exports = {
  apps: [
    {
      name: 'smart-monkey-backend',
      cwd: './backend',
      script: 'server.js',
      env_development: {
        NODE_ENV: 'development',
        PORT: 5001,
        FRONTEND_URL: 'http://localhost:3001'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5001,
        FRONTEND_URL: 'http://localhost:3001'
      }
    },
    {
      name: 'smart-monkey-frontend',
      cwd: './frontend',
      script: 'npm',
      args: 'start',
      env_development: {
        NODE_ENV: 'development',
        PORT: 3001,
        REACT_APP_API_URL: 'http://localhost:5001'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
        REACT_APP_API_URL: 'http://localhost:5001'
      }
    }
  ]
}; 