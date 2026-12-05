import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const serverSource = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
const telemetrySource = readFileSync(new URL("../routes/telemetry.ts", import.meta.url), "utf8");
const clientConfig = JSON.parse(readFileSync(new URL("../../../tsconfig.client.json", import.meta.url), "utf8")) as { compilerOptions?: { customConditions?: string[] } };

test("Devvit server starts through the request-context adapter", () => {
  assert.match(serverSource, /from "@hono\/node-server"/);
  assert.match(serverSource, /createServer,\s*getServerPort/);
  assert.match(serverSource, /serve\(\{/);
  assert.match(serverSource, /fetch: app\.fetch/);
  assert.match(serverSource, /createServer,/);
  assert.match(serverSource, /port: getServerPort\(\)/);
  assert.doesNotMatch(serverSource, /export default app/);
});

test("client TypeScript uses the Devvit browser export condition", () => {
  assert.deepEqual(clientConfig.compilerOptions?.customConditions, ["browser"]);
});

test("Hono server mounts the native Devvit Journeys routes", () => {
  assert.match(serverSource, /app\.route\("\/api\/telemetry",\s*telemetryRoutes\)/);
  assert.doesNotMatch(serverSource, /createTelemetryRouter/);
  for (const endpoint of ["app-ready", "start", "progress", "interaction", "end"]) {
    assert.match(telemetrySource, new RegExp(`\\/journey\\/${endpoint}`));
  }
  assert.match(telemetrySource, /TelemetryPluginDefinition/);
  assert.match(telemetrySource, /context\.metadata/);
});

test("Redis transaction reads are not consumed as direct values", () => {
  assert.doesNotMatch(serverSource, /^\s*(?:const|return|await)\s+.*transaction\.get\(/m);
  assert.match(serverSource, /function parseJson<T>\(value: string \| null \| undefined/);
  assert.match(serverSource, /type RedditPostId = `t3_\$\{string\}`/);
});

test("app-install post creation failure does not fail installation", () => {
  assert.match(serverSource, /installed-post-deferred/);
  assert.match(serverSource, /Create today's Kolorly post/);
});
