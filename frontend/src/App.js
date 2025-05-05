import React from 'react';
import Dashboard from './components/Dashboard';
import './App.css'; // We'll create this file next

function App() {
    return (
        <div>
            <div className="app-header">
                <img 
                    src="/logo.svg" 
                    alt="Company Logo" 
                    className="app-logo" 
                />
                <h2 className="app-title">🐵 Smart Monkey Dashboard  🐵</h2>
            </div>
            <Dashboard />
        </div>
    );
}

export default App;