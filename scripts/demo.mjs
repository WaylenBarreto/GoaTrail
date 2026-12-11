import { spawn } from "node:child_process";
import { once } from "node:events";
const seed = spawn(process.execPath, ["functions/seed.mjs"], {
  stdio: "inherit",
});
const [code] = await once(seed, "exit");
if (code !== 0) process.exit(code || 1);
const vite = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "3000"],
  {
    stdio: "inherit",
    env: { ...process.env, VITE_FIREBASE_EMULATORS: "true" },
  },
);
const [status] = await once(vite, "exit");
process.exitCode = status || 0;
