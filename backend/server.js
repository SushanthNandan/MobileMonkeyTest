const express = require('express');
const http = require('http'); // Import the http module
const bodyParser = require('body-parser');
const dataRoutes = require('./routes/dataRoutes'); // Import the routes
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const monkeyRoutes = require('./routes/monkeyRoutes');
const apkRoutes = require('./routes/apkRoutes'); // Import APK routes
const testRoutes = require('./routes/testRoutes'); // Import test routes

// Define PORT variable at the top
const PORT = process.env.PORT || 5001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const INSTANCE_NAME = process.env.INSTANCE_NAME || 'Smart Monkey';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || `smart-monkey-${PORT}`;

console.log(`Starting ${INSTANCE_NAME} dashboard on port ${PORT}`);
console.log(`Frontend URL: ${FRONTEND_URL}`);
console.log(`MongoDB URI: ${MONGODB_URI}/${DB_NAME}`);
const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors({
  origin: FRONTEND_URL, // Use environment variable for CORS
  credentials: true
}));
app.use(bodyParser.json()); // Parse JSON request bodies
app.use('/api', dataRoutes); // Use the routes under the "/api" prefix
app.use('/screenshots', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, 'screenshots')));
app.use('/api/monkey', monkeyRoutes);
app.use('/api/apk', apkRoutes); // Use APK routes under "/api/apk" prefix
app.use('/api/tests', testRoutes); // Use test routes under "/api/tests" prefix

// Make the apks directory accessible for downloads
app.use('/apks', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, '../apks')));

// MongoDB connection - use different database for each instance
mongoose.connect(`${MONGODB_URI}/${DB_NAME}`)
    .then(() => console.log(`MongoDB connected to database: ${DB_NAME}`))
    .catch(err => console.error('MongoDB connection error:', err));

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error handler:', err);
    res.status(500).send({ error: 'Internal Server Error' });
});

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV}`);
});