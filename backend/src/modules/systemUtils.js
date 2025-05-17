const { execCmd } = require('./adbUtils');
const { log, monkeyLogs } = require('./logger');
const { loadAppConfig } = require('./appConfigLoader');
const { deviceId } = loadAppConfig();


function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function ensureWiFiEnabled() {
    try {
        await execCmd(`adb -s ${deviceId} shell svc wifi enable`);
        monkeyLogs('✅ Ensured Wi-Fi is enabled');
    } catch (err) {
        monkeyLogs('Wi-Fi check error:', err);
    }
}

module.exports = {
    delay,
    ensureWiFiEnabled
};