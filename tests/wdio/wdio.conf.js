const path = require('path');
const { loadAppConfig } = require('../../backend/src/modules/appConfigLoader');

// Get app config from the environment (set by monkeyController)
const appName = process.env.APP_NAME;
let appPackage = process.env.PACKAGE_NAME;
let appActivity = null;

// If we have an app name but not a package name, try to load it from app config
if (appName && !appPackage) {
    try {
        console.log(`Loading app config for: ${appName}`);
        const { appConfig } = loadAppConfig();
        if (appConfig) {
            appPackage = appConfig.packageName;
            appActivity = appConfig.activityName;
            if (appActivity && appActivity.includes('/')) {
                // Get only the part after the slash to avoid prefixing issues
                appActivity = appActivity.split('/')[1];
                console.log(`Extracted activity: ${appActivity}`);
            }
            console.log(`Loaded from config - Package: ${appPackage}, Activity: ${appActivity}`);
        }
    } catch (error) {
        console.error('Error loading app config:', error);
    }
}

// Helper function to properly format activity name for Appium 2
function getFormattedActivity(activityName, packageName) {
    if (!activityName) return null;
    
    // If activity already has package prefix, use it as is
    if (activityName.startsWith(packageName)) {
        return activityName;
    }
    
    // If activity is a full path with package/activity format
    if (activityName.includes('/')) {
        return activityName.split('/')[1];
    }
    
    // If activity is just the activity class without package
    if (activityName.includes('.')) {
        return activityName;
    }
    
    return activityName;
}

// WebdriverIO configuration for Android Appium tests (compatible with Appium 2)
exports.config = {
    runner: 'local',
    hostname: process.env.APPIUM_HOST || 'localhost',
    port: parseInt(process.env.APPIUM_PORT || '4723', 10),
    // For Appium 2, use either '/wd/hub' or '/' depending on your setup
    // If you get connection errors, try switching between these options
    path: process.env.APPIUM_PATH || '/wd/hub',
    
    // Specify test files
    specs: [
        path.join(__dirname, './**/*.test.js')
    ],
    
    // Exclude patterns
    exclude: [],
    
    // Max number of parallel instances
    maxInstances: 1,
    
    // Capabilities for Appium 2 (UiAutomator2 driver)
    capabilities: [{
        'appium:deviceName': process.env.DEVICE_ID || '192.168.100.39:7417', // Add fallback
        'appium:automationName': 'UiAutomator2',
        'platformName': 'Android',
        'appium:newCommandTimeout': 600,
        'appium:uiautomator2ServerInstallTimeout': 120000, // Increase timeout to 2 minutes
        'appium:adbExecTimeout': 120000, // Add ADB execution timeout (2 minutes)
        'appium:androidInstallTimeout': 180000, // Add Android install timeout (3 minutes)
        'appium:noReset': true, // Set to true to keep app data between sessions
        // Include app path if specified in environment
        ...(process.env.APK_PATH && { 'appium:app': process.env.APK_PATH }),
        // Include app package and activity if available
        ...(appPackage && { 'appium:appPackage': appPackage }),
        ...(appActivity && { 'appium:appActivity': getFormattedActivity(appActivity, appPackage) })
    }],
    
    // Test execution configuration
    logLevel: 'info',
    bail: 0,
    // This should match the path above for consistency
    baseUrl: '/wd/hub',
    waitforTimeout: 30000, // Increase default wait timeout
    connectionRetryTimeout: 240000, // Increase connection retry timeout to 4 minutes
    connectionRetryCount: 1,
    
    // Report configuration
    reporters: [
        'spec',
        ['mochawesome', {
            outputDir: './tests/wdio/reports',
            outputFileFormat: function(opts) {
                return `results-${opts.cid}.json`
            }
        }]
    ],
    
    // Disabling the built-in Appium service as we'll start Appium manually
    // services: [
    //     ['appium', {
    //         command: 'appium',
    //         logPath: './appium-logs',
    //         args: {
    //             // Appium 2 args format
    //             allowInsecure: ['chromedriver_autodownload'],
    //             relaxedSecurity: true,
    //             sessionOverride: true,
    //             basePath: '/',
    //             // Driver-specific server args if needed
    //             'use-drivers': ['uiautomator2'],
    //             'no-reset': true,
    //             'debug-log-spacing': true,
    //         }
    //     }]
    // ],
    
    // HTTP request settings - adding custom headers and timeout
    requestOptions: {
        timeout: 240000, // Increase request timeout to 4 minutes
        strictSSL: false // Disable strict SSL for local development
    },
    
    // Test framework configuration
    framework: 'mocha',
    mochaOpts: {
        ui: 'bdd',
        timeout: 600000, // Increase test timeout to 10 minutes
    },
    
    // Babel setup for ES6 imports
    autoCompileOpts: {
        autoCompile: true,
        tsNodeOpts: {
            transpileOnly: true
        },
        babelOpts: {
            babelrc: true,
            presets: [
                ['@babel/preset-env', {
                    targets: {
                        node: 'current'
                    }
                }]
            ]
        }
    },
    
    // Custom hooks
    before: async function () {
        // Add any setup code here before tests run
        console.log('WebdriverIO session started with Appium 2');
        
        // Log the configuration details
        console.log('Test configuration:');
        if (process.env.DEVICE_ID) console.log(`- Device ID: ${process.env.DEVICE_ID}`);
        if (process.env.APK_PATH) console.log(`- APK Path: ${process.env.APK_PATH}`);
        if (appPackage) console.log(`- Package Name: ${appPackage}`);
        if (appActivity) console.log(`- Activity Name: ${appActivity}`);
        
        // Set up babel register for ES6 imports
        require('@babel/register')({
            presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
            only: [path.join(__dirname, './**/*.js')]
        });
    },
    
    after: async function () {
        // Add any teardown code here after tests complete
        console.log('WebdriverIO session ended');
    },
    
    // Additional hooks if needed
    beforeTest: async function (test) {
        console.log(`Running test: ${test.title}`);
    },
    
    afterTest: async function (test, context, { error, result, duration, passed, retries }) {
        console.log(`Test ${test.title} finished with status: ${passed ? 'PASSED' : 'FAILED'}`);
        if (!passed) {
            console.log('Error:', error);
            
            // Take screenshot on failure
            if (browser && browser.takeScreenshot) {
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const filepath = path.join(__dirname, 'screenshots', `FAILED_${test.title}_${timestamp}.png`);
                try {
                    const screenshot = await browser.takeScreenshot();
                    require('fs').writeFileSync(filepath, Buffer.from(screenshot, 'base64'));
                    console.log(`Screenshot saved to: ${filepath}`);
                } catch (e) {
                    console.error(`Failed to take screenshot: ${e.message}`);
                }
            }
        }
    }
}; 