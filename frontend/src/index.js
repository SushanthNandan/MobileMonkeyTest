import React from 'react';
import ReactDOM from 'react-dom/client'; // Import from react-dom/client
import './index.css'; // Optional: Add global styles if needed
import App from './App';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';

// Create a root and render the App component
const root = ReactDOM.createRoot(document.getElementById('root')); // Matches the "root" div in public/index.html
root.render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);