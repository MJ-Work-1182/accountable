// Starting and stopping Accountable's two servers. Shared by `npm run dev` and the
// end-to-end tests. Node built-ins only.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";
import { ROOT } from "./setup.mjs";

const isWindows = process.platform === "win32";

/** The backend: Uvicorn on 127.0.0.1 only. `--no-sync` so nothing reaches for the network. */
export function backendCommand({ apiPort }) {
  return {
    command: "uv",
    args: ["run", "--no-sync", "uvicorn", "accountable.main:app", "--host", "127.0.0.1", "--port", String(apiPort)],
  };
}

/** The frontend: Vite, proxying /api to the backend. */
export function frontendCommand() {
  return {
    command: process.execPath,
    args: [join(ROOT, "node_modules", "vite", "bin", "vite.js")],
    cwd: join(ROOT, "frontend"),
  };
}

export function serverEnv({ apiPort, webPort, db, viteCache }) {
  const env = { ...process.env, ACCOUNTABLE_API_PORT: String(apiPort), ACCOUNTABLE_WEB_PORT: String(webPort) };
  if (db) env.ACCOUNTABLE_DB = db;
  if (viteCache) env.ACCOUNTABLE_VITE_CACHE = viteCache;
  return env;
}

/** True if nothing is listening on the port. */
export function portIsFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

/** Waits until the URL answers with any HTTP status. */
export async function waitForUrl(url, { timeoutMs = 60_000, child } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) throw new Error(`The server for ${url} stopped while starting.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
      await response.body?.cancel();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error(`${url} didn't answer within ${timeoutMs / 1000} seconds.`);
}

/** Starts a process in its own group, so the whole tree can be stopped later. */
export function startProcess({ command, args, cwd = ROOT, env, stdio = "pipe" }) {
  return spawn(command, args, { cwd, env, stdio, detached: !isWindows, windowsHide: true });
}

/** Stops a process and everything it started, on every platform. */
export function killTree(child) {
  if (!child || child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
  } else {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

/**
 * Starts a backend and a Vite server on the given ports and database, and waits until
 * both answer. Used by the end-to-end tests. Returns a `stop` function.
 * @param {{ apiPort: number, webPort: number, db?: string, viteCache?: string, log?: (line: string) => void }} options
 */
export async function startServers({ apiPort, webPort, db, viteCache, log = () => {} }) {
  const env = serverEnv({ apiPort, webPort, db, viteCache });
  const backend = startProcess({ ...backendCommand({ apiPort }), env });
  const frontend = startProcess({ ...frontendCommand(), env });
  for (const [name, child] of [["api", backend], ["web", frontend]]) {
    child.stdout?.on("data", (d) => log(`[${name}] ${d}`));
    child.stderr?.on("data", (d) => log(`[${name}] ${d}`));
  }
  const stop = () => {
    killTree(backend);
    killTree(frontend);
  };
  try {
    await waitForUrl(`http://127.0.0.1:${apiPort}/api/meta`, { child: backend });
    await waitForUrl(`http://127.0.0.1:${webPort}/`, { child: frontend });
  } catch (error) {
    stop();
    throw error;
  }
  return { backend, frontend, stop, stopBackend: () => killTree(backend) };
}

/**
 * Starts just the backend, used by tests that restart it.
 * @param {{ apiPort: number, db?: string, log?: (line: string) => void }} options
 */
export async function startBackend({ apiPort, db, log = () => {} }) {
  const env = serverEnv({ apiPort, webPort: 0, db });
  const backend = startProcess({ ...backendCommand({ apiPort }), env });
  backend.stdout?.on("data", (d) => log(`[api] ${d}`));
  backend.stderr?.on("data", (d) => log(`[api] ${d}`));
  try {
    await waitForUrl(`http://127.0.0.1:${apiPort}/api/meta`, { child: backend });
  } catch (error) {
    killTree(backend);
    throw error;
  }
  return backend;
}
