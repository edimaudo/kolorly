import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const [major, minor, patch] = process.versions.node.split(".").map(Number);
const supportedNode =
  major > 22 ||
  (major === 22 && (minor > 20 || (minor === 20 && patch >= 0)));

if (!supportedNode) {
  console.error(
    `Kolorly requires Node.js 22.20.0 or newer. Current version: ${process.versions.node}. ` +
      "Switch to Node.js 24 (recommended), then run npm run dev again.",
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
if (!serverSource.includes("createServer(app)") || !serverSource.includes("server.listen(getServerPort()")) {
  console.error(
    "The Devvit server is not started with the required createServer adapter. " +
      "Import createServer/getServerPort from @devvit/web/server, then call " +
      "createServer(app).listen(getServerPort()) so Reddit, Redis and request context work.",
  );
  process.exit(1);
}

console.log(`Kolorly development environment ready (Node.js ${process.versions.node}).`);
