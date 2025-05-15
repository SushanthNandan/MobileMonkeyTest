/**
 * Common utility functions for WebdriverIO tests
 */

/**
 * Waits for an element to be visible and then clicks it
 * @param {string} selector - Element selector
 * @param {number} timeout - Timeout in milliseconds
 */
export async function clickWhenVisible(selector, timeout = 10000) {
    const element = await $(selector);
    await element.waitForDisplayed({ timeout });
    await element.click();
}

/**
 * Waits for an element to be visible and then inputs text
 * @param {string} selector - Element selector
 * @param {string} text - Text to input
 * @param {number} timeout - Timeout in milliseconds
 */
export async function inputText(selector, text, timeout = 10000) {
    const element = await $(selector);
    await element.waitForDisplayed({ timeout });
    await element.clearValue();
    await element.setValue(text);
}

/**
 * Checks if an element exists
 * @param {string} selector - Element selector
 * @returns {boolean} - True if element exists, false otherwise
 */
export async function elementExists(selector, timeout = 5000) {
    try {
        const element = await $(selector);
        return await element.waitForExist({ timeout });
    } catch (e) {
        return false;
    }
}

/**
 * Waits for a specific text to be visible on the screen
 * @param {string} text - Text to wait for
 * @param {number} timeout - Timeout in milliseconds
 */
export async function waitForText(text, timeout = 10000) {
    const selector = `//*[contains(@text, "${text}")]`;
    const element = await $(selector);
    await element.waitForDisplayed({ timeout });
}


/**
 * Closes any keyboard that might be open
 */
export async function closeKeyboard() {
    try {
        await browser.hideKeyboard();
    } catch (error) {
        // Keyboard might already be hidden, so we can ignore errors
        console.log('Could not hide keyboard, might already be hidden');
    }
}

/**
 * Waits for the app to be stable (no loading indicators)
 * @param {number} timeout - Total timeout in milliseconds
 * @param {number} interval - Check interval in milliseconds
 */
export async function waitForAppStable(timeout = 30000, interval = 1000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
        // Check for common loading indicators
        const loadingVisible = await elementExists('*[contains(@resource-id, "loading")]') ||
                              await elementExists('*[contains(@resource-id, "progress")]') ||
                              await elementExists('*[contains(@class, "ProgressBar")]');
        
        if (!loadingVisible) {
            // If no loading indicators are visible, wait a bit more and check again
            await browser.pause(interval);
            const stillNoLoading = !(await elementExists('*[contains(@resource-id, "loading")]') ||
                                 await elementExists('*[contains(@resource-id, "progress")]') ||
                                 await elementExists('*[contains(@class, "ProgressBar")]'));
            
            if (stillNoLoading) {
                return true; // App is stable
            }
        }
        
        await browser.pause(interval);
    }
    
    console.warn('Timeout waiting for app to be stable');
    return false;
}

/**
 * Installs an APK on the device
 * @param {string} apkPath - Full path to the APK file
 */
export async function installApp(apkPath) {
    try {
        console.log(`Installing app from: ${apkPath}`);
        
        // Check if the path exists
        const fs = require('fs');
        if (!fs.existsSync(apkPath)) {
            throw new Error(`APK file not found at path: ${apkPath}`);
        }
        
        // For WebdriverIO with Appium, the app path is typically set in capabilities
        // If we've reached here, it means we need to install manually
        console.log('Installing app manually using driver.installApp()');
        await driver.installApp(apkPath);
        
        
        console.log('App installation completed successfully');
        return true;
    } catch (error) {
        console.error(`Error installing app: ${error.message}`);
        throw error;
    }
}

/**
 * Launches the app with the given package name
 * @param {string} packageName - Android package name
 */
export async function launchApp(packageName) {
    console.log(`Launching app: ${packageName}`);
    
    // Check if app is installed
    const isInstalled = await driver.isAppInstalled(packageName);
    if (!isInstalled) {
        throw new Error(`App ${packageName} is not installed!`);
    }
    
    // Start the app
    await driver.activateApp(packageName);
    
    // Wait for app to stabilize
}

/**
 * Closes the app with the given package name
 * @param {string} packageName - Android package name
 */
export async function closeApp(packageName) {
    console.log(`Closing app: ${packageName}`);
    await driver.terminateApp(packageName);
}

/**
 * Restarts the app with the given package name
 * @param {string} packageName - Android package name
 */
export async function restartApp(packageName) {
    console.log(`Restarting app: ${packageName}`);
    await closeApp(packageName);
    await browser.pause(2000); // Short pause to make sure app is fully closed
    await launchApp(packageName);
}

/**
 * Goes back using the Android back button
 */
export async function goBack() {
    await driver.back();
} 