const express = require('express');
const http = require('http'); // Import the http module
const bodyParser = require('body-parser');
const fs = require('fs');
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
const { scheduleCleanupJob } = require('./cron/cleanupJob'); // Import cleanup job
const monthlyMetricsRouter = require('./routes/monthlyMetrics');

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
let server;

// Store product config in app.locals for access throughout the app
app.locals.product = PRODUCT;

// CORS configuration with detailed logging
const corsOptions = {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
};

// Apply CORS middleware with options
app.use(cors(corsOptions));

// Add headers middleware with logging
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Content-Length, X-Requested-With');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    // Log incoming requests
    console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
    
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
    } else {
        next();
    }
});

app.use(bodyParser.json({ limit: '50mb' })); // Increase payload limit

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
app.use('/api/metrics', monthlyMetricsRouter);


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

// Serve static files from the React build directory
app.use(express.static(path.join(__dirname, '../frontend/build')));

// Serve images from the frontend public directory
app.use('/images', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, '../frontend/public/images')));

// Handle shared routes - serve the React app for /shared routes
app.get(/^\/shared\/.+$/, (req, res) => {
    const configuredFrontendUrl = process.env.FRONTEND_URL;
    const currentPort = process.env.PORT || 5002;

    // Always prefer redirecting to the configured frontend dev/server if specified
    if (configuredFrontendUrl && configuredFrontendUrl !== `http://localhost:${currentPort}`) {
        const frontendSharedUrl = `${configuredFrontendUrl}${req.originalUrl}`;
        return res.redirect(frontendSharedUrl);
    }

    // Fallback to serving the built React app
    const indexPath = path.join(__dirname, '../frontend/build/index.html');
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.status(404).send('React app not found. Please build the frontend first.');
    }
});

// Handle all other routes by serving the React app (for client-side routing)
app.get(/.*/, (req, res) => {
    const configuredFrontendUrl = process.env.FRONTEND_URL;
    const currentPort = process.env.PORT || 5002;

    // Always prefer redirecting to the configured frontend dev/server if specified
    if (configuredFrontendUrl && configuredFrontendUrl !== `http://localhost:${currentPort}`) {
        const frontendUrl = `${configuredFrontendUrl}${req.originalUrl}`;
        return res.redirect(frontendUrl);
    }

    // Fallback to serving the built React app
    const indexPath = path.join(__dirname, '../frontend/build/index.html');
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.status(404).send('React app not found. Please build the frontend first.');
    }
});

// Global error handler with detailed logging
app.use((err, req, res, next) => {
    console.error('Global error handler:', {
        error: err.message,
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        timestamp: new Date().toISOString()
    });
    res.status(500).send({ error: 'Internal Server Error', message: err.message });
});

// Enhanced MongoDB connection with retries and detailed logging
async function connectToMongoDB(retries = 5, delay = 5000) {
    for (let i = 0; i < retries; i++) {
        try {
            console.log(`MongoDB connection attempt ${i + 1} of ${retries}`);
            await mongoose.connect(`${MONGODB_URI}/${DB_NAME}`, {
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
                connectTimeoutMS: 10000,
            });
            console.log(`MongoDB successfully connected to database: ${DB_NAME}`);
            
            // Monitor MongoDB connection state
            mongoose.connection.on('disconnected', () => {
                console.error('MongoDB disconnected! Attempting to reconnect...');
                setTimeout(() => connectToMongoDB(1), 5000);
            });
            
            mongoose.connection.on('error', (err) => {
                console.error('MongoDB connection error:', err);
            });
            
            return true;
        } catch (err) {
            console.error(`MongoDB connection attempt ${i + 1} failed:`, {
                error: err.message,
                timestamp: new Date().toISOString(),
                details: err.stack
            });
            if (i < retries - 1) {
                console.log(`Waiting ${delay/1000} seconds before next attempt...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    return false;
}

// Enhanced port check
async function isPortInUse(port) {
    return new Promise((resolve) => {
        const tempServer = http.createServer();
        tempServer.once('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                console.error(`Port ${port} is already in use!`);
                resolve(true);
            }
        });
        tempServer.once('listening', () => {
            tempServer.close();
            resolve(false);
        });
        tempServer.listen(port);
    });
}

// Improved graceful shutdown
async function shutdownGracefully() {
    console.log('Initiating graceful shutdown...');
    
    // Set a timeout for the shutdown process
    const shutdownTimeout = setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
    }, 10000);
    
    try {
        if (server) {
            await new Promise((resolve) => {
                server.close(() => {
                    console.log('HTTP server closed successfully');
                    resolve();
                });
            });
        }
        
        if (mongoose.connection.readyState === 1) {
            await mongoose.connection.close(false);
            console.log('MongoDB connection closed successfully');
        }
        
        clearTimeout(shutdownTimeout);
        console.log('Graceful shutdown completed');
        process.exit(0);
    } catch (err) {
        console.error('Error during shutdown:', err);
        process.exit(1);
    }
}

// Handle process termination
process.on('SIGTERM', shutdownGracefully);
process.on('SIGINT', shutdownGracefully);
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    shutdownGracefully();
});

// Enhanced server startup
async function startServer() {
    try {
        // Check if port is already in use
        const portInUse = await isPortInUse(PORT);
        if (portInUse) {
            console.error(`Port ${PORT} is already in use. Please free up the port or use a different one.`);
            process.exit(1);
        }

        // Connect to MongoDB with retries
        const mongoConnected = await connectToMongoDB();
        if (!mongoConnected) {
            console.error('Failed to connect to MongoDB after multiple retries. Exiting...');
            process.exit(1);
        }

        // Initialize cleanup job after MongoDB connection is established
        console.log('Initializing cleanup job...');
        scheduleCleanupJob();
        console.log('Cleanup job scheduled successfully');

        // Create and start HTTP server with connection tracking
        server = http.createServer(app);
        
        // Track active connections
        let connections = new Set();
        
        server.on('connection', (conn) => {
            connections.add(conn);
            conn.on('close', () => connections.delete(conn));
        });

        server.listen(PORT, () => {
            console.log(`Server successfully started on http://localhost:${PORT}`);
            console.log(`Environment: ${process.env.NODE_ENV}`);
            console.log('Server ready to accept connections');
        });

        // Enhanced error handling for server
        server.on('error', (error) => {
            console.error('Server error:', {
                error: error.message,
                code: error.code,
                timestamp: new Date().toISOString(),
                stack: error.stack
            });
            shutdownGracefully();
        });

    } catch (error) {
        console.error('Fatal error during server startup:', {
            error: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString()
        });
        process.exit(1);
    }
}

// Start the server
startServer();