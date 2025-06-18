#!/bin/bash

# Code Coverage Processing Script
# This script processes local code coverage logs and runs analysis
# Usage: ./process_code_coverage.sh <runId> <RN_Build>
# Or set environment variables: runId and RN_Build

set -e  # Exit on any error

# Function to display usage
usage() {
    echo "Usage: $0 <runId> <RN_Build>"
    echo "   OR: Set environment variables runId and RN_Build"
    echo ""
    echo "Examples:"
    echo "  $0 monkey_run_05-27-2025--00-01-30_DEVICE123_app_1.0.0 10.0.0-story-TNR-225-631/PS/584"
    echo "  runId=monkey_run_05-27-2025--00-01-30_DEVICE123_app_1.0.0 RN_Build=10.0.0-story-TNR-225-631/PS/584 $0"
    exit 1
}

# Get parameters from command line arguments or environment variables
if [ $# -eq 2 ]; then
    # Use command line arguments
    runId="$1"
    RN_Build="$2"
    echo "Using command line arguments:"
    echo "  runId: $runId"
    echo "  RN_Build: $RN_Build"
elif [ $# -eq 0 ]; then
    # Use environment variables
    if [ -z "$runId" ] || [ -z "$RN_Build" ]; then
        echo "Error: Missing required parameters"
        echo ""
        usage
    fi
    echo "Using environment variables:"
    echo "  runId: $runId"
    echo "  RN_Build: $RN_Build"
else
    echo "Error: Invalid number of arguments"
    echo ""
    usage
fi

# Define local paths
local_log_path="logs/${runId}"
rnPath="s3://g24x7.artifacts/reverie-native/${RN_Build}/instrument/rktracer/"

# Check if local log directory exists
if [ ! -d "$local_log_path" ]; then
    echo "Error: Local log directory does not exist: $local_log_path"
    exit 1
fi

# Display current working directory
echo "Current working directory:"
pwd

# Clean up and create working directory
echo "Setting up working directory..."
rm -rf rktracercode_${runId}
mkdir rktracercode_${runId}

# Copy logs from local directory instead of S3
echo "Copying coverage logs from local directory..."
echo "Source: ${local_log_path}"
cp -r ${local_log_path} rktracercode_${runId}/log

# Change to working directory
cd rktracercode_${runId}

# Display directory contents
echo "Working directory contents:"
ls -lrt

echo "Log directory contents:"
ls -lrt log/

# Find and copy coverage log files to current directory
echo "Searching for coverage log files..."
find log/ -name "*device_log*.txt" -type f -exec cp {} . \;

# Count found coverage files
coverage_files=$(ls -1 *device_log*.txt 2>/dev/null | wc -l)
echo "Found $coverage_files coverage log files"

if [ $coverage_files -eq 0 ]; then
    echo "Warning: No coverage log files found. Skipping coverage analysis."
    exit 0
fi

# Rename log files with rk-coverage prefix
echo "Renaming log files with rk-coverage prefix..."
for filename in *device_log*.txt; do 
    if [ -f "$filename" ]; then
        new_name="rk-coverage-${filename}"
        mv "$filename" "$new_name"
        echo "Renamed: $filename -> $new_name"
    fi
done


# Download rktracer tools from S3
echo "Downloading rktracer tools from S3..."
echo "Source: ${rnPath}"
aws s3 cp ${rnPath} rktracer/ --recursive

# Display current directory
echo "Current working directory:"
pwd

# Run rkresults analysis
echo "Running rkresults analysis..."
echo "Processing files: rk-coverage-*.txt"
rkresults rk-coverage-*.txt

# Check if HTML reports were generated in the report directory
echo "Checking for generated HTML reports..."
if [ -d "rktracer/report" ] && ls rktracer/report/*.html 1> /dev/null 2>&1; then
    echo "HTML reports generated successfully in: $(pwd)/rktracer/report/"
    ls -la rktracer/report/*.html
    echo "Reports will be served directly from: rktracercode_${runId}/rktracer/report/"
elif ls *.html 1> /dev/null 2>&1; then
    echo "HTML reports generated in current directory: $(pwd)"
    ls -la *.html
    echo "Note: Reports found in unexpected location. Expected: rktracercode_${runId}/rktracer/report/"
else
    echo "Warning: No HTML reports generated"
    echo "Checked locations:"
    echo "  - $(pwd)/rktracer/report/"
    echo "  - $(pwd)/"
fi

echo "Code coverage processing completed successfully!"
if [ -d "rktracer/report" ] && ls rktracer/report/*.html 1> /dev/null 2>&1; then
    echo "Reports available at: rktracercode_${runId}/rktracer/report/"
else
    echo "Reports location: Check above output for actual location"
fi 