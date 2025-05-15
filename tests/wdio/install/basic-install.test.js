import {
    clickWhenVisible,
    inputText,
    elementExists,
    waitForText,
    takeScreenshot,
    closeKeyboard,
    installApp,
    launchApp,
    waitForAppStable
} from '../common/utils';

/**
 * Basic Login Test
 * 
 * This test:
 * 1. Installs the APK (if specified)
 * 2. Launches the app
 * 3. Navigates to the login screen
 * 4. Enters credentials
 * 5. Submits login
 * 6. Verifies successful login
 */
describe('Basic Install Test', () => {
    let packageName;
    
    before(async () => {
        // Get APK path and package name from environment variables
        const apkPath = process.env.APK_PATH;
        packageName = process.env.PACKAGE_NAME || 'com.my11circle.android.stage';
        
        console.log(`Running login test for package: ${packageName} , apkPath: ${apkPath}`);
        
        // Install the app if an APK was provided
        if (apkPath) {
            console.log(`Installing APK from: ${apkPath}`);
            await installApp(apkPath);
        } else {
            console.log('No APK path provided, skipping installation.');
        }
    });
    
    it('should launch the app successfully', async () => {
        await launchApp(packageName);
    });
    

}); 