const { exec, spawn } = require('child_process');
const fs = require('fs');
const xml2js = require('xml2js');
const path = require('path');

// Create screenshots directory if it doesn't exist
if (!fs.existsSync('screenshots')) {
    fs.mkdirSync('screenshots');
}

var ssFlag=true;

function takeScreenshot() {
    if(ssFlag){
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `screenshots/screen_${timestamp}.png`;
    
        const adb = spawn('adb', ['exec-out', 'screencap', '-p']);
        const output = [];
    
        adb.stdout.on('data', (chunk) => {
            output.push(chunk);
        });
    
        adb.stdout.on('end', () => {
            const buffer = Buffer.concat(output);
            fs.writeFileSync(filename, buffer);
            log(`📸 Screenshot saved: ${filename}`);
        });
    
        adb.stderr.on('data', (data) => {
            console.error(`Screenshot error: ${data}`);
        });
    }
    
}

const PACKAGE_NAME = 'com.my11circle.android.stage';
// 'com.games24x7.my11circle.fantasycricket.stage';
const ACTIVITY_NAME = 'com.my11circle.android.stage/com.games24x7.coregame.common.deeplink.DeepLinkActivity';
const MATCH_LOBBY_DEEPLINK = 'my11circle://https://www.my11circle.com/lobby/addcash';

const screenLimits = {
    CreateTeam: 300,
    Home: 20,
    Login: 10,
    WebView: 20,
};

let screenTimers = {};
let monkeyProcess = null;

function log(msg) {
    console.log(`[${new Date().toLocaleTimeString()}] ${msg}`);
}

function execCmd(cmd) {
    return new Promise((resolve, reject) => {
        exec(cmd, (err, stdout, stderr) => {
            if (err) return reject(stderr);
            resolve(stdout.trim());
        });
    });
}

async function startMonkey() {
    log('Starting Monkey...');
    monkeyProcess = spawn('adb', ['shell', 'monkey', '-s','1','--pct-syskeys','5', '-p', PACKAGE_NAME, '-v', '10000', '--monitor-native-crashes']);
    monkeyProcess.stdout.on('data', data => {});
    monkeyProcess.stderr.on('data', data => {});
    monkeyProcess.on('close', code => {
        log(`🐒 Monkey exited with code ${code}`);
        ssFlag=false;
        // You can also stop screenshotting or other services here if needed
    });
}

async function pauseMonkey() {
    log('Pausing Monkey...');
    await execCmd(`adb shell kill -STOP $(adb shell ps -ef | grep monkey | awk '{print $2}')`);
    await delay(5000);
}

async function resumeMonkey() {
    log('Resuming Monkey...');
    await execCmd(`adb shell kill -CONT $(adb shell ps -ef | grep monkey | awk '{print $2}')`);
}


async function stopMonkey() {
    log('Stopping Monkey...');
    log('Stopping Screenshot cron.');
    ssFlag=false;
    const pidOutput = await execCmd(`adb shell ps | grep monkey`);
    const pid = pidOutput.split(/\s+/)[1];
    if (pid) await execCmd(`adb shell kill ${pid}`);
    if (monkeyProcess) monkeyProcess.kill();
}

async function getCurrentScreen() {
    await execCmd('adb shell uiautomator dump');
    await delay(5000);
    await execCmd('adb pull /sdcard/window_dump.xml');

    const xml = fs.readFileSync('window_dump.xml', 'utf8');
    const parsed = await xml2js.parseStringPromise(xml);
    const nodes = JSON.stringify(parsed);
    if (nodes.includes('Create Team')) return 'CreateTeam';
    if (nodes.includes('Home')) return 'Home';
    if (nodes.includes('My Matches')) return 'Home';
    if (nodes.includes('Login')) return 'Login';
    if (nodes.includes('android.webkit.WebView')) return 'WebView';

    return 'Unknown';
}

async function attemptRecovery(currentScreen) {
    log('Attempting recovery...');
    await execCmd('adb shell input keyevent 4'); // Back
    await delay(5000);

    let screen = await getCurrentScreen();
    if (screen === currentScreen) {
        log('Screen stuck. Resetting app...');
        await resetAppState();
    }
}

async function resetAppState() {
    await pauseMonkey();
    log('Resetting app state...');
    await execCmd(`adb shell am force-stop ${PACKAGE_NAME}`);
    await delay(5000);
    log('Starting app again...');
    await execCmd(`adb shell am start -n ${ACTIVITY_NAME}`);
    screenTimers = {};
    await delay(5000);
    await resumeMonkey();
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function mainLoop() {


    // Every minute, make sure Wi-Fi is ON
    setInterval(() => {
        execCmd('adb shell svc wifi enable')
            .then(() => log('✅ Ensured Wi-Fi is enabled'))
            .catch(err => console.error('Wi-Fi check error:', err));
    }, 5000);

    await startMonkey();

    setInterval(() => {
        takeScreenshot();
    }, 3000);

    while (true) {
        try {
            const currentScreen = await getCurrentScreen();
            const now = Date.now() / 1000;

            if (!screenTimers[currentScreen]) screenTimers[currentScreen] = now;

            const elapsed = now - screenTimers[currentScreen];
            const limit = screenLimits[currentScreen] || 0;

            log(`Screen: ${currentScreen} | Time: ${Math.floor(elapsed)}s / ${limit}s`);

            if (limit > 0 && elapsed > limit) {
                await attemptRecovery(currentScreen);
                screenTimers[currentScreen] = Date.now() / 1000;
            }
        } catch (err) {
            console.error('Error:', err);
        }

        await delay(10000);
    }
}

mainLoop();
