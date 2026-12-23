import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test as base, expect, type Page } from "@playwright/test";
import { killTree, startBackend, startServers } from "../scripts/servers.mjs";

const ROOT = join(import.meta.dirname, "..");

export type Servers = {
  url: string;
  apiUrl: string;
  apiPort: number;
  webPort: number;
  db: string;
  /** Wipes the worker's database and fills it with the sample data again. */
  reseed: () => void;
  /** Stops the backend, leaving Vite running. */
  stopBackend: () => Promise<void>;
  /** Starts the backend again on the same port and database. */
  startBackend: () => Promise<void>;
};

type WorkerFixtures = { servers: Servers };
type TestFixtures = {
  /** Console messages a test expects, such as a failed request it caused on purpose. */
  allowConsole: (string | RegExp)[];
};

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

function runCli(db: string, ...args: string[]) {
  const result = spawnSync("uv", ["run", "--no-sync", "python", "-m", "accountable.cli", ...args], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: db },
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`accountable.cli ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  servers: [
    async ({}, use, workerInfo) => {
      const apiPort = 8800 + workerInfo.parallelIndex;
      const webPort = 5200 + workerInfo.parallelIndex;
      const dir = mkdtempSync(join(tmpdir(), "accountable-e2e-"));
      const db = join(dir, "accountable.db");
      const viteCache = join(ROOT, "node_modules", `.vite-e2e-${workerInfo.parallelIndex}`);
      const logs: string[] = [];
      const log = (line: string) => {
        logs.push(line);
        if (logs.length > 400) logs.shift();
      };
      let servers;
      try {
        servers = await startServers({ apiPort, webPort, db, viteCache, log });
      } catch (error) {
        throw new Error(`${(error as Error).message}\n${logs.join("")}`);
      }
      let backend = servers.backend;
      await use({
        url: `http://127.0.0.1:${webPort}`,
        apiUrl: `http://127.0.0.1:${apiPort}`,
        apiPort,
        webPort,
        db,
        reseed: () => runCli(db, "seed", "--yes"),
        stopBackend: async () => {
          killTree(backend);
          // Give the port a moment to close, so the test sees a real outage.
          await new Promise((resolve) => setTimeout(resolve, 300));
        },
        startBackend: async () => {
          backend = await startBackend({ apiPort, db, log });
        },
      });
      killTree(backend);
      servers.stop();
      rmSync(dir, { recursive: true, force: true });
    },
    { scope: "worker", timeout: 120_000 },
  ],

  baseURL: async ({ servers }, use) => {
    await use(servers.url);
  },

  allowConsole: [[], { option: true }],

  // Every test fails on a console error or warning, an uncaught error, or a request
  // to anything outside this computer (C2, Q2).
  page: async ({ page, allowConsole }, use) => {
    const problems: string[] = [];
    const allowed = (text: string) =>
      allowConsole.some((pattern) => (typeof pattern === "string" ? text.includes(pattern) : pattern.test(text)));
    page.on("console", (message) => {
      if (message.type() !== "error" && message.type() !== "warning") return;
      const text = `${message.type()}: ${message.text()} (${message.location().url})`;
      if (!allowed(text)) problems.push(text);
    });
    page.on("pageerror", (error) => {
      const text = `uncaught: ${error.message}`;
      if (!allowed(text)) problems.push(text);
    });
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return;
      if (!LOCAL_HOSTS.has(url.hostname)) problems.push(`outside request: ${request.url()}`);
    });
    await use(page);
    expect(problems, "console errors, warnings or outside requests").toEqual([]);
  },
});

export { expect };

/** Opens a path and waits for the app's shell to be on screen. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
}
