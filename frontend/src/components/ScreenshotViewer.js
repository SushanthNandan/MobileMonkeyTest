import React from 'react';

function ScreenshotViewer({ screenshots }) {
    return (
        <div className="row">
            {screenshots.map((screenshot, index) => (
                <div className="col-md-4 mb-3" key={index}>
                    <img
                        src={`http://localhost:5001${screenshot.screenshotPath}`} // Use the public URL
                        alt={`Screenshot ${index}`}
                        className="img-fluid rounded shadow"
                    />
                </div>
            ))}
        </div>
    );
}

export default ScreenshotViewer;