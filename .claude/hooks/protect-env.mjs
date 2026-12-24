// Claude Code PreToolUse hook: refuses any edit to .env (or .env.local and the like), which holds
// this computer's secrets and stays out of git. It covers the file tools and any shell command that
// names the file, since a shell command can write it too. .env.example holds no secrets, so it's fine.
import { readFileSync } from "node:fs";

const ENV_FILE = /^\.env(\..+)?$/;
const isEnvFile = (path) => {
  const name = path.split(/[\\/]/).pop() ?? "";
  return ENV_FILE.test(name) && name !== ".env.example";
};

function targets(toolName, toolInput) {
  if (toolName === "Bash" || toolName === "PowerShell") {
    // Every word of the command, split on the characters that can end a path in a shell.
    return String(toolInput.command ?? "").split(/[\s"'`;&|<>()=,]+/);
  }
  return [toolInput.file_path, toolInput.notebook_path].filter((path) => typeof path === "string");
}

const { tool_name: toolName, tool_input: toolInput = {} } = JSON.parse(readFileSync(0, "utf8"));
const blocked = targets(toolName, toolInput).find(isEnvFile);

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          `${blocked} holds this computer's secrets, so Claude may not change it (or run a command that names it). ` +
          "Ask the owner to make the change. Keep settings that need documenting in .env.example.",
      },
    }),
  );
}
