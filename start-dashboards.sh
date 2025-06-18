#!/bin/bash

# Make sure the products config directory exists
mkdir -p backend/config/products

# Start all dashboards using PM2
echo "Starting Smart Monkey dashboards..."
pm2 start ecosystem.config.js

# Wait for all services to start
sleep 5

# Display status
pm2 status

echo ""
echo "Dashboards are running at:"
echo "- Main Dashboard: http://localhost:3000"
echo "- My11Circle Dashboard: http://localhost:3001"
echo "- RummyCircle Dashboard: http://localhost:3002"
echo ""
echo "To stop all dashboards, run: pm2 stop all" 