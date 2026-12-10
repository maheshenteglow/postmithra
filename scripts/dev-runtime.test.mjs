import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  getDevMirrorPath,
  isPortAvailable,
  selectDevPort,
  spawnDevServer,
} from "./dev-runtime.mjs";

async function reservePort(host, ipv6Only) {
  const server = createServer();
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen({ port: 0, host, ipv6Only }, resolveListen);
  });
  return { port: server.address().port, server };
}

async function closeServer(server) {
  await new Promise((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
}

test("detects an available port", async () => {
  const { port, server } = await reservePort("127.0.0.1", true);
  await closeServer(server);
  assert.equal(await isPortAvailable(port), true);
});

test("detects an IPv4 listener", async (t) => {
  const { port, server } = await reservePort("127.0.0.1", true);
  t.after(() => closeServer(server));
  assert.equal(await isPortAvailable(port), false);
});

for (const { name, ipv6Only } of [
  { name: "IPv6-only", ipv6Only: true },
  { name: "IPv6 dual-stack", ipv6Only: false },
]) {
  test(`detects an ${name} listener`, async (t) => {
    let reservation;
    try {
      reservation = await reservePort("::", ipv6Only);
    } catch (error) {
      if (["EAFNOSUPPORT", "EADDRNOTAVAIL", "EINVAL"].includes(error.code)) {
        t.skip(`IPv6 is unavailable on this host (${error.code})`);
        return;
      }
      throw error;
    }

    t.after(() => closeServer(reservation.server));
    assert.equal(await isPortAvailable(reservation.port), false);
  });
}

test("selects the primary port when available", async () => {
  const calls = [];
  const port = await selectDevPort({
    primaryPort: 3003,
    fallbackPort: 3004,
    checkPort: async (candidate) => {
      calls.push(candidate);
      return true;
    },
  });
  assert.equal(port, 3003);
  assert.deepEqual(calls, [3003]);
});

test("selects the fallback when the primary port is occupied", async () => {
  const port = await selectDevPort({
    primaryPort: 3003,
    fallbackPort: 3004,
    checkPort: async (candidate) => candidate !== 3003,
  });
  assert.equal(port, 3004);
});

test("reports a clear error when both ports are occupied", async () => {
  await assert.rejects(
    selectDevPort({ checkPort: async () => false }),
    /Ports 3003 and 3004 are both occupied; PostMitra was not started\./,
  );
});

test("uses a separate development mirror for each selected port", () => {
  const root = join(tmpdir(), "postmitra-mirrors");
  const primaryMirror = getDevMirrorPath(root, 3003);
  const fallbackMirror = getDevMirrorPath(root, 3004);

  assert.notEqual(primaryMirror, fallbackMirror);
  assert.notEqual(join(primaryMirror, ".next"), join(fallbackMirror, ".next"));
});

test("reports a child process startup failure", async () => {
  const missingExecutable = join(tmpdir(), `postmitra-missing-${process.pid}.exe`);
  const { completion } = spawnDevServer({
    executable: missingExecutable,
    args: [],
    cwd: process.cwd(),
    env: process.env,
    spawnProcess: spawn,
  });

  await assert.rejects(completion, { code: "ENOENT" });
});
