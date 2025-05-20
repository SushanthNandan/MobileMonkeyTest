const { execCmd } = require('./adbUtils');
const {  monkeyLogs } = require('./logger');


function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function ensureWiFiEnabled(deviceId) {
    try {
        await execCmd(`adb -s ${deviceId} shell svc wifi enable`);
        monkeyLogs('[SystemUtils] ✅ Ensured Wi-Fi is enabled');
    } catch (err) {
        monkeyLogs('[SystemUtils] Wi-Fi check error:', err);
    }
}

module.exports = {
    delay,
    ensureWiFiEnabled
};