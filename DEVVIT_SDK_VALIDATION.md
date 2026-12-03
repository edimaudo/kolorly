# Kolorly Devvit SDK compatibility fixes

This update addresses the SDK and deployment issues identified in the December 2, 2026 review.

## Source changes

- `submitCustomPost()` now receives `textFallback` as `{ text: string }`, matching the current Reddit API shape.
- The Reddit permission scope is `moderator`, required for the app's `setUserFlair()` call. `asUser: ["SUBMIT_COMMENT"]` remains in place for the explicit user-attributed share action.
- The flair endpoint fetches the player's existing flair before changing it. It preserves the existing flair text and CSS class, appends the Kolorly achievement, avoids duplicate achievements, and refuses to truncate existing flair text.
- `App.Ready` is now called through the typed Journeys client method after the UI has rendered. The previous `unknown as ReadyTelemetry` assertion has been removed.
- Devvit packages are pinned to `0.15.6`. Vite is pinned to `7.3.5`, consistent with the current Devvit toolchain. Hono, TypeScript and Node types are also pinned rather than using `latest`.
- GitHub Actions workflows are included at the repository root under `.github/workflows/`.

## Validation performed in this environment

- `npm test`: **15 tests passed**.
- `package.json` and `devvit.json`: valid JSON.
- Both GitHub Actions workflow files: valid YAML.
- Full `npm run type-check` and `npm run build`: **not completed here**. The source archive has no installed dependencies, and the environment could not resolve the missing `@types/node` package. GitHub Actions is configured to install dependencies and run both checks with Node.js 24.
- No Reddit playtest or public submission was performed.

## Dependency lockfile

All direct dependencies are pinned, but this source package does not include a generated `package-lock.json`. The workflows currently use `npm install`, so transitive packages are resolved when the workflow runs. For fully reproducible dependency resolution, generate and commit the lockfile from a Node.js 24 environment:

```bash
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
```

After committing `package-lock.json`, change the workflow install step from `npm install` to `npm ci`.

## Relevant Reddit documentation

- [Devvit Journeys](https://developers.reddit.com/docs/capabilities/analytics/devvit-journeys)
- [Reddit API: Subreddit and user flair](https://developers.reddit.com/docs/api/public-api/classes/Subreddit)
- [Reddit API FAQ: preserving existing user flair](https://developers.reddit.com/docs/guides/faq)
- [Devvit CLI](https://developers.reddit.com/docs/guides/tools/devvit_cli)
- [Devvit changelog](https://developers.reddit.com/docs/changelog)
