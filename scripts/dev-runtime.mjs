import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";

export function isPortAvailable(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError(`Invalid TCP port: ${port}`);
  }

  if (process.platform === "win32") {
    const result = execFileSync(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `$ErrorActionPreference = 'Stop'; Get-Command Get-NetTCPConnection -ErrorAction Stop | Out-Null; $listener = Get-NetTCPConnection -State Listen -ErrorAction Stop | Where-Object { $_.LocalPort -eq ${port} } | Select-Object -First 1; if ($listener) { 'occupied' } else { 'available' }`,
      ],
      { encoding: "utf8", windowsHide: true },
    ).trim();

    if (result === "occupied") return Promise.resolve(false);
    if (result === "available") return Promise.resolve(true);
    return Promise.reject(new Error(`Unable to determine whether port ${port} is available.`));
  }

  return new Promise((resolvePort, rejectPort) => {
    const server = createServer();
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE") {
        resolvePort(false);
      } else {
        rejectPort(error);
      }
    });
    server.listen({ port, host: "::", ipv6Only: false }, () => {
      server.close((error) => {
        if (error) {
          rejectPort(error);
        } else {
          resolvePort(true);
        }
      });
    });
  });
}

export async function selectDevPort({
  primaryPort = 3003,
  fallbackPort = 3004,
  checkPort = isPortAvailable,
} = {}) {
  if (await checkPort(primaryPort)) return primaryPort;
  if (await checkPort(fallbackPort)) return fallbackPort;
  throw new Error(`Ports ${primaryPort} and ${fallbackPort} are both occupied; PostMitra was not started.`);
}

export function getDevMirrorPath(stagingRoot, port) {
  return join(stagingRoot, `dev-${port}`);
}

export function spawnDevServer({ executable, args, cwd, env, spawnProcess = spawn }) {
  const child = spawnProcess(executable, args, {
    cwd,
    env,
    stdio: "inherit",
  });

  const completion = new Promise((resolveCompletion, rejectCompletion) => {
    child.once("error", rejectCompletion);
    child.once("exit", (code, signal) => resolveCompletion({ code, signal }));
  });

  return { child, completion };
}
