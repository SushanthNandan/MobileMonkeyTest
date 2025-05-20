const { exec } = require('child_process');

/**
 * Check if a specific exact package is installed on a device
 * @param {string} deviceId - The ADB device ID
 * @param {string} exactPackageName - The exact package name to check
 * @returns {Promise<boolean>} - True if the exact package is installed
 */
async function isExactPackageInstalled(deviceId, exactPackageName) {
    try {
        // Check if any packages match the exact name (not a substring)
        const command = `adb -s ${deviceId} shell "pm list packages | grep '^package:${exactPackageName}$'"`;
        
        const result = await new Promise((resolve) => {
            exec(command, (error, stdout, stderr) => {
                // grep returns exit code 1 if no matches were found
                if (error && error.code === 1) {
                    // No exact match found
                    resolve(false);
                    return;
                }
                
                // Check if we got an exact match
                resolve(stdout.trim() === `package:${exactPackageName}`);
            });
        });
        
        return result;
    } catch (error) {
        console.error(`[DeviceUtils] Error checking exact package: ${error.message}`);
        return false;
    }
}

/**
 * Check if a package with a specific name is NOT installed
 * @param {string} deviceId - The ADB device ID
 * @param {string} packageName - Base package name to check
 * @param {string[]} excludeSuffixes - Suffixes to exclude (e.g., ['.stage', '.dev'])
 * @returns {Promise<boolean>} - True if no matching package is installed
 */
async function isPackageWithoutSuffixInstalled(deviceId, packageName, excludeSuffixes = []) {
    try {
        // Build grep pattern to exclude suffixes
        const excludePattern = excludeSuffixes.length > 0 
            ? `| grep -v '${excludeSuffixes.join("\\|")}'` 
            : '';
            
        // Command to check for package without specified suffixes
        const command = `adb -s ${deviceId} shell "pm list packages | grep '${packageName}' ${excludePattern} | wc -l"`;
        
        const result = await new Promise((resolve) => {
            exec(command, (error, stdout, stderr) => {
                if (error) {
                    console.error(`[DeviceUtils] Command error: ${error.message}`);
                    resolve(false);
                    return;
                }
                
                // Parse the count of matching packages
                const count = parseInt(stdout.trim(), 10);
                resolve(count > 0);
            });
        });
        
        return result;
    } catch (error) {
        console.error(`[DeviceUtils] Error checking package without suffix: ${error.message}`);
        return false;
    }
}

module.exports = {
    isExactPackageInstalled,
    isPackageWithoutSuffixInstalled
}; 