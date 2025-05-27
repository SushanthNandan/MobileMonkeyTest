const fs = require('fs');
const path = require('path');

// Store runIds in a JSON file that persists across process restarts
const STORE_PATH = path.join(process.cwd(), 'runIdStore.json');

// Initialize the store if it doesn't exist
if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify({
        currentRunId: null,
        activeRuns: {}
    }));
}

// Read the store with error handling and retries
const readStore = () => {
    let retryCount = 0;
    const maxRetries = 3;
    
    while (retryCount < maxRetries) {
        try {
            if (!fs.existsSync(STORE_PATH)) {
                console.log('[RunIdStore] Store file does not exist, creating empty store');
                writeStore({ currentRunId: null, activeRuns: {} });
                return { currentRunId: null, activeRuns: {} };
            }
            
            const content = fs.readFileSync(STORE_PATH, 'utf8');
            if (!content || content.trim() === '') {
                console.log('[RunIdStore] Store file is empty, initializing');
                writeStore({ currentRunId: null, activeRuns: {} });
                return { currentRunId: null, activeRuns: {} };
            }
            
            return JSON.parse(content);
        } catch (error) {
            retryCount++;
            console.error(`[RunIdStore] Error reading runId store (attempt ${retryCount}/${maxRetries}):`, error);
            
            if (retryCount >= maxRetries) {
                console.error('[RunIdStore] Max retries reached, returning empty store');
                return { currentRunId: null, activeRuns: {} };
            }
            
            // Small delay before retrying
            const delay = retryCount * 100;
            console.log(`[RunIdStore] Retrying in ${delay}ms...`);
            new Promise(resolve => setTimeout(resolve, delay));
        }
    }
};

// Write to the store with atomic file writes
const writeStore = (data) => {
    try {
        // Write to a temporary file first
        const tempPath = `${STORE_PATH}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
        
        // Then rename (atomic operation on most file systems)
        fs.renameSync(tempPath, STORE_PATH);
    } catch (error) {
        console.error('[RunIdStore] Error writing to runId store:', error);
    }
};

// Get the current runId
const getCurrentRunId = () => {
    const store = readStore();
    return store.currentRunId;
};

// Set the current runId
const setCurrentRunId = (runId) => {
    if (!runId) {
        console.error('[RunIdStore] WARNING: Attempted to set null/undefined runId');
        return;
    }
    
    //console.log(`[RunIdStore] Setting current runId to: ${runId}`);
    const store = readStore();
    store.currentRunId = runId;
    writeStore(store);
};

// Track a new test run
const trackRun = (runId, metadata = {}) => {
    if (!runId) {
        console.error('[RunIdStore] WARNING: Attempted to track null/undefined runId');
        return;
    }
    
    console.log(`[RunIdStore] Tracking new run: ${runId}`);
    console.log(`[RunIdStore] DEBUG: Storing metadata:`, JSON.stringify(metadata, null, 2));
    const store = readStore();
    store.activeRuns[runId] = {
        ...metadata,
        startTime: new Date().toISOString()
    };
    store.currentRunId = runId;
    writeStore(store);
};

// Complete a test run without clearing the current runId
const completeRun = (runId, status, metadata = {}) => {
    if (!runId) {
        console.error('[RunIdStore] WARNING: Attempted to complete null/undefined runId');
        return;
    }
    
    console.log(`[RunIdStore] Marking run ${runId} as completed with status ${status}`);
    const store = readStore();
    if (store.activeRuns[runId]) {
        store.activeRuns[runId] = {
            ...store.activeRuns[runId],
            ...metadata,
            status,
            endTime: new Date().toISOString()
        };
        
        // Don't clear the current runId yet - we might still need it
        // for further processing in the same execution context
        writeStore(store);
        console.log(`[RunIdStore] Run ${runId} marked as completed with status ${status}, but kept as current`);
    } else {
        console.log(`[RunIdStore] Run ${runId} not found in active runs, creating completion record anyway`);
        store.activeRuns[runId] = {
            status,
            endTime: new Date().toISOString(),
            ...metadata
        };
        writeStore(store);
    }
};

// Explicitly clear the current runId when we're completely done with it
const finalizeRun = (runId) => {
    if (!runId) {
        console.error('[RunIdStore] WARNING: Attempted to finalize null/undefined runId');
        return;
    }
    
    const store = readStore();
    if (store.currentRunId === runId) {
        console.log(`[RunIdStore] Finalizing run ${runId} - clearing as current runId`);
        store.currentRunId = null;
        writeStore(store);
    } else if (store.currentRunId) {
        console.log(`[RunIdStore] Not finalizing ${runId} - current runId is ${store.currentRunId}`);
    } else {
        console.log(`[RunIdStore] Current runId is already null, nothing to finalize`);
    }
};

// Get a specific run
const getRun = (runId) => {
    if (!runId) return null;
    
    const store = readStore();
    return store.activeRuns[runId] || null;
};

// Get run data (alias for getRun for compatibility)
const getRunData = (runId) => {
    const result = getRun(runId);
    console.log(`[RunIdStore] DEBUG: getRunData(${runId}) returning:`, JSON.stringify(result, null, 2));
    return result;
};

// Get all active runs
const getAllRuns = () => {
    const store = readStore();
    return store.activeRuns || {};
};

module.exports = {
    getCurrentRunId,
    setCurrentRunId,
    trackRun,
    completeRun,
    finalizeRun,
    getRun,
    getRunData,
    getAllRuns
}; 