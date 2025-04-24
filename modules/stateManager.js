let screenTimers = {};

function getScreenTimers() {
    return screenTimers;
}

function setScreenTimers(newTimers) {
    screenTimers = newTimers;
}

function updateScreenTimer(screen, value) {
    screenTimers[screen] = value;
}

module.exports = {
    getScreenTimers,
    setScreenTimers,
    updateScreenTimer
};