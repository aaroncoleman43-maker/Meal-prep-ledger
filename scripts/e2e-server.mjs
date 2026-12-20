// Starts the app for end-to-end tests against the test database, with dev sign-in and mocked AI.
import { execSync, spawn } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit", env: process.env });
run("npx prisma migrate deploy");
run("npx tsx prisma/seed.ts");
run("npx next build");
const p = spawn("npx", ["next", "start", "-p", process.env.PORT ?? "3100"], { stdio: "inherit", env: process.env });
const stop = () => p.kill("SIGTERM");
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
p.on("exit", (code) => process.exit(code ?? 0));
