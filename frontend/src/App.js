import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import ProductConfig from './components/ProductConfig';
import Analysis from './components/Analysis';
import SharedRunView from './components/SharedRunView';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './App.css'; // We'll create this file next

function App() {
    return (
        <Router>
            <div>
                <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/products" element={<ProductConfig />} />
                    <Route path="/analysis" element={<Analysis />} />
                    <Route path="/shared/:shareToken" element={<SharedRunView />} />
                    <Route path="/analyze" element={<div className="container mt-5"><h1>Analysis</h1><p>Analytics page coming soon...</p></div>} />
                    <Route path="/admin" element={<div className="container mt-5"><h1>Admin</h1><p>Admin panel coming soon...</p></div>} />
                </Routes>
            </div>
        </Router>
    );
}

export default App;