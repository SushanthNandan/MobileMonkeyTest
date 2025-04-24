const { execCmd ,spawnCmd} = require('./adbUtils');
const { log ,monkeyLogs} = require('./logger');
const { delay } = require('./systemUtils');
const {  setScreenshotFlag } = require('./screenshotUtils');

let monkeyProcess = null;

async function startMonkey(packageName) {
    log('Starting Monkey...');
    monkeyLogs('Starting Monkey...');
    monkeyProcess = spawnCmd('adb', ['shell', 'monkey', '-s', '50', '--throttle', '0', '--pct-syskeys', '10', '--pct-touch', '50', '--pct-majornav', '10', '-p', packageName, '-v', '10000']);
    monkeyProcess.stdout.on('data', data => monkeyLogs(`[Monkey] ${data}`));
    monkeyProcess.on('close', code => {
        log(`🐒 Monkey exited with code ${code}`);
        monkeyLogs(`🐒 Monkey exited with code ${code}`);
        setScreenshotFlag(false);
    });
}

async function pauseMonkey() {
    log('Pausing Monkey...');
    monkeyLogs('Pausing Monkey...');
    await execCmd(`adb shell kill -STOP $(adb shell ps -ef | grep monkey | awk '{print $2}')`);
    await delay(5000);
}

async function resumeMonkey() {
    log('Resuming Monkey...');
    monkeyLogs('Resuming Monkey...');
    await execCmd(`adb shell kill -CONT $(adb shell ps -ef | grep monkey | awk '{print $2}')`);
}


async function stopMonkey() {
    log('Stopping Monkey...');
    await execCmd(`adb shell kill $(adb shell ps -ef | grep monkey | awk '{print $2}')`);
    if (monkeyProcess) monkeyProcess.kill();
}

module.exports = {
    startMonkey,
    stopMonkey,
    pauseMonkey,
    resumeMonkey
};



