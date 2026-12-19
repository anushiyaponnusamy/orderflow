import { spawn } from "node:child_process";
import { Console } from "node:console";
import process from "node:process";
import { clearTimeout, setTimeout } from "node:timers";

const logger = new Console({
  stdout: process.stdout,
  stderr: process.stderr,
});

const API_ENTRY = "dist/src/server.js";
const WORKER_ENTRY = "dist/src/workers/worker.js";

const WORKER_RESTART_DELAY_MS = 5000;
const SHUTDOWN_GRACE_PERIOD_MS = 10000;

let apiProcess;
let workerProcess;
let workerRestartTimer;
let shuttingDown = false;

function startProcess(entry, name) {
  logger.log(`[${name}] Starting: ${entry}`);

  const child = spawn(process.execPath, [entry], {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  });

  child.on("error", (error) => {
    logger.error(`[${name}] Failed to start:`, error);
  });

  return child;
}

function stopProcess(child, name, signal = "SIGTERM") {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  logger.log(`[${name}] Sending ${signal}`);
  child.kill(signal);
}

function scheduleWorkerRestart() {
  if (shuttingDown || workerRestartTimer) {
    return;
  }

  logger.warn(`[worker] Restarting in ${WORKER_RESTART_DELAY_MS / 1000} seconds...`);

  workerRestartTimer = setTimeout(() => {
    workerRestartTimer = undefined;
    startWorker();
  }, WORKER_RESTART_DELAY_MS);
}

function startWorker() {
  if (shuttingDown) {
    return;
  }

  const child = startProcess(WORKER_ENTRY, "worker");

  workerProcess = child;

  child.on("close", (code, signal) => {
    if (workerProcess === child) {
      workerProcess = undefined;
    }

    if (shuttingDown) {
      return;
    }

    logger.error(`[worker] Exited. Code: ${code}, Signal: ${signal}`);

    scheduleWorkerRestart();
  });
}

function shutdown(exitCode, signal = "SIGTERM") {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  process.exitCode = exitCode;

  logger.log("[supervisor] Shutting down...");

  if (workerRestartTimer) {
    clearTimeout(workerRestartTimer);
    workerRestartTimer = undefined;
  }

  stopProcess(apiProcess, "api", signal);
  stopProcess(workerProcess, "worker", signal);

  const forceKillTimer = setTimeout(() => {
    logger.error("[supervisor] Grace period expired. Forcing shutdown.");

    stopProcess(apiProcess, "api", "SIGKILL");
    stopProcess(workerProcess, "worker", "SIGKILL");
  }, SHUTDOWN_GRACE_PERIOD_MS);

  forceKillTimer.unref();
}

apiProcess = startProcess(API_ENTRY, "api");

apiProcess.on("close", (code, signal) => {
  logger.error(`[api] Exited. Code: ${code}, Signal: ${signal}`);

  if (!shuttingDown) {
    shutdown(code === 0 ? 0 : 1);
  }
});

startWorker();

process.on("SIGTERM", () => shutdown(0, "SIGTERM"));
process.on("SIGINT", () => shutdown(0, "SIGINT"));

logger.log("[supervisor] API and worker supervisor started.");
