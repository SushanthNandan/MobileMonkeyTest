import React from 'react';
import './Navbar.css'; // We'll create this file next

function Navbar() {
    return (
        <nav className="navbar navbar-light bg-light">
            <div className="container-fluid">
                <div className="navbar-brand">
                    {/* Logo moved to App.js */}
                </div>
            </div>
        </nav>
    );
}

export default Navbar;