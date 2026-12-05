import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const major = Number(process.versions.node.split(".")[0]);
const supportedNode = major >= 24;

if (!supportedNode) {
  console.error(
    `Kolorly requires Node.js 24.0.0 or newer. Current version: ${process.versions.node}. ` +
      "Switch to Node.js 24, then run npm run dev again.",
  );
  process.exit(1);
}

const binarySuffix = process.platform === "win32" ? ".cmd" : "";
const requiredBinaries = ["vite", "devvit"];

function missingBinaries() {
  return requiredBinaries.filter((name) =>
    !existsSync(resolve("node_modules", ".bin", `${name}${binarySuffix}`)),
  );
}

let missing = missingBinaries();
if (missing.length > 0) {
  console.log(
    `Kolorly is missing ${missing.join(" and ")}. Installing project dependencies, including devDependencies...`,
  );

  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const install = spawnSync(
    npmCommand,
    ["install", "--include=dev", "--no-audit", "--no-fund"],
    { stdio: "inherit", shell: process.platform === "win32" },
  );

  if (install.error) {
    console.error(`Could not start npm install: ${install.error.message}`);
    process.exit(1);
  }
  if (install.status !== 0) {
    console.error("Dependency installation failed. Resolve the npm error and retry.");
    process.exit(install.status ?? 1);
  }

  missing = missingBinaries();
}

if (missing.length > 0) {
  console.error(
    `Required local binaries are still missing: ${missing.join(", ")}. ` +
      "Run npm install --include=dev and check that npm has not been configured to omit devDependencies.",
  );
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(resolve("devvit.json"), "utf8"));
} catch (error) {
  console.error(`Could not read devvit.json: ${error.message}`);
  process.exit(1);
}

const serverDir = manifest.server?.dir ?? "dist/server";
const serverEntry = manifest.server?.entry ?? "index.js";
if (serverDir !== "dist/server" || serverEntry !== "index.cjs") {
  console.error(
    `Devvit Vite output mismatch: this project builds dist/server/index.cjs, ` +
      `but devvit.json currently points to ${serverDir}/${serverEntry}. ` +
      'Set server.dir to "dist/server" and server.entry to "index.cjs".',
  );
  process.exit(1);
}


const serverSourcePath = resolve("src/server/index.ts");
if (!existsSync(serverSourcePath)) {
  console.error("Missing src/server/index.ts. The Devvit server entrypoint is required.");
  process.exit(1);
}
const serverSource = readFileSync(serverSourcePath, "utf8");
const hasHonoDevvitBootstrap =
  serverSource.includes('from "@hono/node-server"') &&
  serverSource.includes("serve({") &&
  serverSource.includes("fetch: app.fetch") &&
  serverSource.includes("createServer,") &&
  serverSource.includes("port: getServerPort()");
if (!hasHonoDevvitBootstrap) {
  console.error(
    "The Hono server is not using the Devvit Web request-context adapter. " +
      "Use serve({ fetch: app.fetch, createServer, port: getServerPort() }) " +
      "from @hono/node-server and @devvit/web/server.",
  );
  process.exit(1);
}

console.log(`Kolorly development environment ready (Node.js ${process.versions.node}).`);
