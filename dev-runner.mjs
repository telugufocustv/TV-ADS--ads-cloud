import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["server.js"], { stdio: "inherit", shell: false }),
  spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "--host", "0.0.0.0"], { stdio: "inherit", shell: false })
];

const shutdown = (code = 0) => {
  for (const child of children) {
    try { child.kill(); } catch {}
  }
  process.exit(code);
};

for (const child of children) child.on("exit", code => {
  if (code !== null && code !== 0) shutdown(code);
});
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
