import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const serverSource = readFileSync(new URL("../index.ts", import.meta.url), "utf8");

test("Devvit server starts through the request-context adapter", () => {
  assert.match(serverSource, /createServer,\s*getServerPort/);
  assert.match(serverSource, /createServer\(app\)/);
  assert.match(serverSource, /server\.listen\(getServerPort\(\)/);
  assert.doesNotMatch(serverSource, /export default app/);
});

test("app-install post creation failure does not fail installation", () => {
  assert.match(serverSource, /installed-post-deferred/);
  assert.match(serverSource, /Create today's Kolorly post/);
});
