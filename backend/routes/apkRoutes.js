const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const router = express.Router();

// Define storage location and naming strategy for uploaded APKs
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const apkDir = path.join(__dirname, '../../apks');
        // Create the directory if it doesn't exist
        if (!fs.existsSync(apkDir)) {
            fs.mkdirSync(apkDir, { recursive: true });
        }
        cb(null, apkDir);
    },
    filename: (req, file, cb) => {
        // Generate a unique ID for the APK file
        const uniqueId = crypto.randomBytes(8).toString('hex');
        const originalName = file.originalname;
        // Keep the original file name, but add a unique ID to avoid conflicts
        cb(null, `${uniqueId}_${originalName}`);
    }
});

// Set up multer middleware with file filter
const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        // Only accept APK files
        if (file.mimetype === 'application/vnd.android.package-archive' || 
            file.originalname.endsWith('.apk')) {
            cb(null, true);
        } else {
            cb(new Error('Only APK files are allowed'));
        }
    },
    limits: {
        fileSize: 100 * 1024 * 1024, // Limit file size to 100MB
    }
});

// Helper function to get APK metadata
const getApkMetadata = (apkFile) => {
    const stats = fs.statSync(apkFile.path);
    return {
        id: apkFile.filename.split('_')[0], // Extract unique ID from filename
        name: apkFile.originalname,
        filename: apkFile.filename,
        path: apkFile.path,
        size: stats.size,
        uploadDate: stats.mtime
    };
};

// Store APK information in a JSON file
const saveApkDatabase = (apks) => {
    const dbPath = path.join(__dirname, '../../apks/apk_database.json');
    fs.writeFileSync(dbPath, JSON.stringify(apks, null, 2));
};

// Load APK information from the JSON file
const loadApkDatabase = () => {
    const dbPath = path.join(__dirname, '../../apks/apk_database.json');
    if (fs.existsSync(dbPath)) {
        const data = fs.readFileSync(dbPath, 'utf8');
        return JSON.parse(data);
    }
    return [];
};

// Endpoint to upload an APK file
router.post('/upload', upload.single('apk'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }

        // Get metadata for the uploaded APK
        const apkMetadata = getApkMetadata(req.file);
        
        // Load existing APKs and add the new one
        const apks = loadApkDatabase();
        apks.push(apkMetadata);
        
        // Save updated APK database
        saveApkDatabase(apks);

        res.json({ 
            success: true, 
            message: 'APK uploaded successfully', 
            apk: apkMetadata,
            apkId: apkMetadata.id
        });
    } catch (error) {
        console.error('Error uploading APK:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint to list all APK files
router.get('/list', (req, res) => {
    try {
        // Load APK database
        const apks = loadApkDatabase();
        
        // Validate that files still exist
        const validApks = apks.filter(apk => fs.existsSync(apk.path));
        
        // If any files were missing, update the database
        if (validApks.length !== apks.length) {
            saveApkDatabase(validApks);
        }
        
        res.json({ success: true, apkFiles: validApks });
    } catch (error) {
        console.error('Error listing APK files:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint to get a specific APK file
router.get('/:id', (req, res) => {
    try {
        const { id } = req.params;
        
        // Load APK database
        const apks = loadApkDatabase();
        
        // Find the requested APK
        const apk = apks.find(a => a.id === id);
        
        if (!apk || !fs.existsSync(apk.path)) {
            return res.status(404).json({ success: false, error: 'APK not found' });
        }
        
        // Return APK information
        res.json({ success: true, apk });
    } catch (error) {
        console.error('Error retrieving APK:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint to download a specific APK file
router.get('/download/:id', (req, res) => {
    try {
        const { id } = req.params;
        
        // Load APK database
        const apks = loadApkDatabase();
        
        // Find the requested APK
        const apk = apks.find(a => a.id === id);
        
        if (!apk || !fs.existsSync(apk.path)) {
            return res.status(404).json({ success: false, error: 'APK not found' });
        }
        
        // Send the file for download
        res.download(apk.path, apk.name);
    } catch (error) {
        console.error('Error downloading APK:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint to delete an APK file
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;
        
        // Load APK database
        const apks = loadApkDatabase();
        
        // Find the APK to delete
        const apkIndex = apks.findIndex(a => a.id === id);
        
        if (apkIndex === -1) {
            return res.status(404).json({ success: false, error: 'APK not found' });
        }
        
        const apk = apks[apkIndex];
        
        // Delete the file if it exists
        if (fs.existsSync(apk.path)) {
            fs.unlinkSync(apk.path);
        }
        
        // Remove from database and save
        apks.splice(apkIndex, 1);
        saveApkDatabase(apks);
        
        res.json({ success: true, message: 'APK deleted successfully' });
    } catch (error) {
        console.error('Error deleting APK:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router; 