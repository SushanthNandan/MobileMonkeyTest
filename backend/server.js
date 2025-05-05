const express = require('express');
const http = require('http'); // Import the http module
const bodyParser = require('body-parser');
const dataRoutes = require('./routes/dataRoutes'); // Import the routes
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const monkeyRoutes = require('./routes/monkeyRoutes');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(bodyParser.json()); // Parse JSON request bodies
app.use('/api', dataRoutes); // Use the routes under the "/api" prefix
app.use('/screenshots', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Allow all origins
    next();
}, express.static(path.join(__dirname, 'screenshots')));
app.use('/api/monkey', monkeyRoutes);


// MongoDB connection
mongoose.connect('mongodb://localhost:27017/smart-monkey')
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.error('MongoDB connection error:', err));



// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error handler:', err);
    res.status(500).send({ error: 'Internal Server Error' });
});



const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV}`);

});