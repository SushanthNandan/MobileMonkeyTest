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
const configRoutes = require('./routes/configRoutes'); // Import config routes
const productRoutes = require('./routes/productRoutes'); // Import product routes
const apiRoutes = require('./routes/api'); // Add this line
const performanceMetricsRouter = require('./routes/performanceMetrics');
const coverageRoutes = require('./routes/coverage'); // Add coverage routes
const permanentRunRoutes = require('./routes/permanentRun'); // Import permanent run routes

// Define PORT variable at the top
const PORT = process.env.PORT || 5001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const INSTANCE_NAME = process.env.INSTANCE_NAME || 'Smart Monkey';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || `smart-monkey-${PORT}`;
const PRODUCT = process.env.PRODUCT || null; // Product filter (rummycircle or my11circle)

console.log(`Starting ${INSTANCE_NAME} dashboard on port ${PORT}`);
if (PRODUCT) {
    console.log(`Product-specific dashboard for: ${PRODUCT}`);
}
console.log(`Frontend URL: ${FRONTEND_URL}`);
console.log(`MongoDB URI: ${MONGODB_URI}/${DB_NAME}`);
const app = express();
const server = http.createServer(app);

// Store product config in app.locals for access throughout the app
app.locals.product = PRODUCT;

// CORS configuration
const corsOptions = {
    origin: ['http://devicelab3.games24x7.com:3002', 'http://devicelab3.games24x7.com:3003', 'http://localhost:3002', 'http://localhost:3003', 'http://localhost:5002', 'http://localhost:5001','http://devicelab3.games24x7.com:5002', 'http://devicelab3.games24x7.com:5001'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
};

// Apply CORS middleware with options
app.use(cors(corsOptions));

// Add headers middleware
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin);
    res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Content-Length, X-Requested-With');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
    } else {
        next();
    }
});

app.use(bodyParser.json()); // Parse JSON request bodies

// Product filter middleware for certain routes
const productFilterMiddleware = (req, res, next) => {
    if (PRODUCT) {
        //console.log(`[ProductFilter] Applying product filter: ${PRODUCT} to ${req.originalUrl}`);
        // Ensure req.query is initialized
        if (!req.query) {
            req.query = {};
        }
        // Set the product parameter
        req.query.product = PRODUCT;
        //console.log(`[ProductFilter] Updated request query: ${JSON.stringify(req.query)}`);
    } else {
        console.log(`[ProductFilter] No product filter for ${req.originalUrl}`);
    }
    next();
};

// Apply the product filter explicitly to these specific routes
app.use('/api/monkey/devices', productFilterMiddleware);
app.use('/api/config/apps', productFilterMiddleware);

// Register routes
app.use('/api/data', dataRoutes);
app.use('/api/monkey', monkeyRoutes);
app.use('/api/apk', apkRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/config', configRoutes);
app.use('/api/products', productRoutes);
app.use('/api', apiRoutes);
app.use('/api', permanentRunRoutes); // Add permanent run routes
app.use('/api/performance-metrics', performanceMetricsRouter);
app.use('/api/coverage', coverageRoutes); // Add coverage routes


// Register test status routes directly
app.use('/api', dataRoutes); // This will make /api/test-statuses accessible

// Base routes
app.use('/screenshots', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, 'screenshots')));

// Add route to serve files from temp directory
app.use('/temp', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(process.cwd(), 'temp')));

// Make the apks directory accessible for downloads
app.use('/apks', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, '../apks')));

// Make the reports directory accessible for viewing HTML reports
app.use('/reports', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, '../reports')));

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