import assert from "node:assert/strict";
import test from "node:test";
import { appendAchievementFlair, REDDIT_USER_FLAIR_TEXT_LIMIT } from "./userFlair.ts";

test("adds an achievement when the user has no existing flair", () => {
  assert.equal(appendAchievementFlair(undefined, "95% Club"), "95% Club");
});

test("preserves existing flair text when appending an achievement", () => {
  assert.equal(appendAchievementFlair("Community Helper", "Eagle Eye"), "Community Helper • Eagle Eye");
});

test("does not duplicate an achievement already present", () => {
  assert.equal(appendAchievementFlair("Community Helper • Eagle Eye", "Eagle Eye"), "Community Helper • Eagle Eye");
});

test("returns null rather than truncating an existing flair", () => {
  const existing = "x".repeat(REDDIT_USER_FLAIR_TEXT_LIMIT - 2);
  assert.equal(appendAchievementFlair(existing, "Eagle Eye"), null);
});

test("trims whitespace around flair values", () => {
  assert.equal(appendAchievementFlair("  Community Helper  ", "  95% Club  "), "Community Helper • 95% Club");
});
