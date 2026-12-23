// npm run dev: set up if needed, start the backend and the frontend, print the address.
import { setup } from "./setup.mjs";
import { backendCommand, frontendCommand, killTree, portIsFree, serverEnv, waitForUrl } from "./servers.mjs";

const WEB_PORT = 5173;
const API_PORT = 8000;

setup();

for (const port of [WEB_PORT, API_PORT]) {
  if (!(await portIsFree(port))) {
    console.error(`\nPort ${port} is in use. Is Accountable already running?\n`);
    process.exit(1);
  }
}

// Imported only after setup, because on the first run it isn't installed yet.
const { default: concurrently } = await import("concurrently");

const env = serverEnv({ apiPort: API_PORT, webPort: WEB_PORT });
const quote = (s) => (/\s/.test(s) ? `"${s}"` : s);
const asCommandLine = ({ command, args }) => [command, ...args].map(quote).join(" ");

const backend = backendCommand({ apiPort: API_PORT });
backend.args.push("--log-level", "warning");
const frontend = frontendCommand();
frontend.args.push("--logLevel", "warn");

const { commands, result } = concurrently(
  [
    { name: "api", command: asCommandLine(backend), env },
    { name: "web", command: asCommandLine(frontend), cwd: frontend.cwd, env },
  ],
  { killOthersOn: ["failure", "success"], prefixColors: ["cyan", "green"] },
);

const stopAll = () => {
  for (const command of commands) {
    if (command.pid !== undefined) killTree({ pid: command.pid, exitCode: null });
  }
};
process.on("SIGINT", () => {
  console.log("\nStopping Accountable.");
  stopAll();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stopAll();
  process.exit(0);
});

try {
  await waitForUrl(`http://127.0.0.1:${API_PORT}/api/meta`);
  await waitForUrl(`http://127.0.0.1:${WEB_PORT}/`);
  console.log(`\nAccountable is running at http://localhost:${WEB_PORT}`);
  console.log("Keep this window open while you use it. Press Ctrl+C to stop it.\n");
} catch (error) {
  console.error(`\nAccountable didn't start: ${error.message}\n`);
  stopAll();
  process.exit(1);
}

result.then(
  () => process.exit(0),
  () => {
    console.error("\nAccountable stopped unexpectedly. See the messages above.\n");
    stopAll();
    process.exit(1);
  },
);
