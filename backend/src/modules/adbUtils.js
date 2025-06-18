const { exec, spawn } = require('child_process');
const { monkeyLogs } = require('./logger'); // Assuming logger.js exists

function execCmd(cmd, ignoreNonZeroExit = false) {
    return new Promise((resolve, reject) => {
        exec(cmd, (err, stdout, stderr) => {
            monkeyLogs(`[AdbUtils] Executing command: ${cmd}`);
            if (err) {
                if (ignoreNonZeroExit && err.code === 1) {
                    monkeyLogs(`[AdbUtils] No matches found for command: ${cmd}`);
                    return resolve(''); // Resolve with an empty string
                }
                const errorMessage = `Command failed: ${cmd}\nError: ${stderr || err.message}`;
                console.error(errorMessage); // Log the error for debugging
               // return reject(new Error(errorMessage)); // Reject with an Error object
               return resolve(''); // Resolve with an empty string

            }
            if (stderr) {
                console.warn(`[AdbUtils] Command executed with warnings: ${cmd}\nWarning: ${stderr}`);
            }
            resolve(stdout.trim()); // Resolve with the trimmed stdout
        });
    });
}


async function runCommand(cmd, label) {
    return new Promise((resolve, reject) => {
        exec(cmd, (err, stdout, stderr) => {
            monkeyLogs(`[AdbUtils] Executing command: ${cmd} with label: ${label}`);
            if (err) {
                const errorMessage = `Command failed: ${cmd}\nError: ${stderr || err.message}`;
                console.error(errorMessage); // Log the error for debugging
                return reject(new Error(errorMessage)); // Reject with an Error object
            }
            if (stderr) {
                console.warn(`[AdbUtils] Command executed with warnings: ${cmd}\nWarning: ${stderr}`);
            }
            resolve(stdout.trim()); // Resolve with the trimmed stdout
        });
    });
}



function spawnCmd(cmd, args) {
    monkeyLogs(`Executing command: ${cmd} with args: ${args}`);
    return spawn(cmd, args);
}

module.exports = {
    execCmd,
    spawnCmd,
    runCommand
};