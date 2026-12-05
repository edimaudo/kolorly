# kolorly

A daily colour-mixing game for Reddit, built as a **Devvit Web** app. The inline post is the invitation; the expanded view is the game. Players match hidden colours using either a full-spectrum two-axis Palette or individual HSL sliders. Results are scored server-side with CIEDE2000 and compared with the subreddit crowd.

## What is implemented

- **Two Reddit entry points:** a 360px inline feed card and an expanded daily game.
- **Daily deterministic puzzle:** SHA-256 seed + `mulberry32`, with four OKLCH-generated targets and a fifth cultural swatch. Friday uses curated theme palettes.
- **Perceptual scoring:** sRGB → D50 Lab → CIEDE2000, then the PRD accuracy conversion and 1,000-point round scoring.
- **Timed game loop:** 12-second countdown, initial HSL values of 180 / 50 / 50, a selectable full-spectrum hue/lightness palette or complete HSL sliders, visible numeric HSL values, refresh recovery, and automatic timeout handling.
- **Reveal:** target / guess split, match percentage, points, crowd average, and cultural note. The technical CIEDE2000 measure is explained in the optional **How scoring works** section on the result card rather than being placed in the main reveal. The reveal stays on screen until the player selects **Next swatch**; there is no automatic 2.5-second advance. The next 12-second round timer starts only after that selection. Refreshing during an inter-round reveal restores the same reveal rather than starting the next timer. The fifth-round reveal also remains visible after refresh until the player selects **See your results**.
- **Result card:** total score, percentile, streak, five-tile inspection, comment sharing, copy fallback, and earned flair equipper.
- **Reddit services:** Redis-backed sessions, crowd aggregates, participant counts, leaderboard ranking, moderator daily-post creation, install trigger, and UTC scheduler.
- **Journeys:** start, five progress milestones, interactions, end event, and receipt-status logging where the SDK exposes the corresponding client method.

## Stack

- Devvit Web, Vite, TypeScript, Hono
- `@devvit/web` server context, Reddit API and Redis
- `@devvit/analytics` Journeys
- Plain HTML, CSS and TypeScript in the client; no React dependency. Inter is loaded from Google Fonts with platform system-font fallbacks.

## Local setup

Prerequisites: Node.js 24 or newer, npm, a Reddit account connected to the [Reddit Developer Platform](https://developers.reddit.com/), and a test subreddit where you have moderator permissions.

```bash
npm install --include=dev
npx devvit login
npm run type-check
npm test
npm run build
```

Create the first private build and install it for playtesting:

```bash
npx devvit upload
npx devvit playtest YOUR_TEST_SUBREDDIT
```

The test subreddit should be one you moderate and should have fewer than 200 subscribers. The Vite plugin is configured in `vite.config.ts`; Devvit uses its client and server build outputs in `dist/`.

For subsequent development, run:

```bash
npm run dev
```

The `devvit.json` `scripts` section configures the Vite build watcher used by the Devvit playtest workflow. You can also run `npm run watch` separately to watch the build output.

## Configure the daily puzzle secret

The server reads an app-global encrypted setting named `puzzleSalt`. Set it after the app has been installed at least once:

```bash
npx devvit settings set puzzleSalt
npx devvit settings list
```

Generate a long random value and keep it private. **Use the same global secret for every subreddit installation and do not rotate it after daily puzzles have been generated.** The salt is not exposed to the client. The install trigger can create the first post before this setting exists, but gameplay remains locked until `puzzleSalt` is set. No public fallback key is shipped, and the first puzzle is generated only after the secret is available.

## Daily post creation

The app attempts to create the current day's post on install and every day at `00:00 UTC`. A moderator can also use the subreddit menu item **Create today's Kolorly post**. Creation is idempotent per subreddit and UTC date. If you open the post before setting `puzzleSalt`, the game displays a setup message; set the secret and reload. If scheduled posting is unavailable in a test install, use the moderator menu item to create the post manually.

The Reddit API requests `moderator` scope for the user-flair feature. Result-comment submission is explicitly run as the current Reddit user through `asUser: ["SUBMIT_COMMENT"]`; moderator-only post creation remains behind moderator menu permissions.

The default issue-number epoch is **2026-10-30 = #001** so the PRD's examples align: 2026-11-12 is #014 and 2026-11-13 is #015. Change `ISSUE_EPOCH_DATE` in `src/server/services/puzzleGen.ts` before launch if your intended first issue date differs.

## Product decisions and platform notes

1. **One puzzle, multiple subreddit installations.** The puzzle is generated from `UTC date + app-global secret`, so every installation produces the same target sequence when configured with the same secret. Redis is installation-scoped, so streaks, crowd averages, daily counts and percentiles are subreddit-local.
2. **Server owns scoring and time.** The client submits only its chosen hex value and round number. The server checks the active round and server timestamp, scores it, updates crowd state, and rejects stale or duplicate round submissions.
3. **Timeout score.** A timed-out round is recorded as zero points and excluded from the crowd mean. A refresh after the 12-second deadline is resolved server-side before the next round starts.
4. **Archive practice.** Older posts remain playable. Archive play does not alter a current streak, daily leaderboard, crowd aggregates, or daily completion statistics.
5. **Flair thresholds are an implementation assumption.** The PRD names `95% Club`, `7-Day Streak`, and `Eagle Eye` but does not define unlock rules. This build uses: 4,750+ total points; a 7-day streak; and 95%+ in every round with no timeout, respectively. Adjust these in `src/server/index.ts` before launch if you want different rules.
6. **Daily reminders are not activated.** The result card explains that push opt-in is unavailable for this app. Reddit's push-notification capability is gated, so this build does not display a non-functional switch.
7. **Journeys may need platform enablement.** The app has `permissions.journeys: true`, mounts a Hono-native telemetry adapter for Reddit Journeys, records receipts, and follows the five-step progression. Reddit may reject or drop Journey events until the app's telemetry map is approved/allowlisted. Receipt messages are logged for diagnosis.
8. **Cultural swatches need editorial review.** The initial 24-colour catalogue and three Friday themes are an authored starter set. Review colour names, regional context, hex values and trivia before making the game broadly available.
9. **The same salt and catalogue are important for historical posts.** Do not change the seed algorithm or the catalogue after launch without a migration plan; old posts may be played as archive practice.
10. **Redis retention should be revisited before broad scale.** Devvit currently documents a 5 GB storage limit per installation. The game intentionally retains sessions, user streak profiles, and crowd means so archive posts can still be practised against the original crowd; add and test a retention/compaction policy before very large deployments.

## Directory

```text
kolorly/
├── assets/
│   ├── cultural_colors.json
│   └── friday_palettes.json
├── src/
│   ├── client/
│   │   ├── splash.html
│   │   ├── splash.ts
│   │   ├── game.html
│   │   ├── game.ts
│   │   ├── api.ts
│   │   ├── telemetry.ts
│   │   └── styles/app.css
│   ├── server/
│   │   ├── index.ts
│   │   ├── routes/telemetry.ts
│   │   └── services/puzzleGen.ts
│   └── shared/
│       ├── colors.ts
│       └── types.ts
├── devvit.json
├── package.json
├── tsconfig.json
├── tsconfig.client.json
├── tsconfig.server.json
├── tsconfig.tools.json
└── vite.config.ts
```

## Verification status for this source revision

The automated Node test suite passes with **20/20 tests**. It includes colour conversion and CIEDE2000 reference checks, palette mapping, deterministic daily puzzle generation, share-text formatting, flair preservation, the Hono server bootstrap, the five Hono-native Journeys endpoints, and regression checks for Redis transaction usage and the typed Reddit post ID. JSON configuration and JavaScript startup-helper syntax are also validated. A full SDK TypeScript check and Vite/Devvit production build have not been completed in this environment because npm registry DNS resolution failed (`EAI_AGAIN`) and the dependencies could not be installed. Run `npm install --include=dev`, `npm run type-check`, and `npm run build` in a Node.js 24 environment before deploying. A live Reddit playtest, assistive-technology testing, and a formal WCAG audit remain outstanding.
## Vercel standalone test build

This project includes a separate Vercel build for reviewing the game in a normal browser before installing it on Reddit. It is a standalone test build, not the production backend:

- `vercel.json` uses `npm run build:vercel` and publishes `dist-vercel/`.
- `vite.config.vercel.ts` builds the two HTML entry points without the Devvit server plugin.
- The Vercel build uses a standalone session adapter backed by browser `localStorage` and sample daily targets.
- Reddit navigation and Journeys use standalone shims; comment sharing and flair are not available in this build. The interface does not display test-environment banners or reset controls.

The normal `npm run build`, `npm run deploy`, and `npm run dev` commands continue to target Devvit. See [DEPLOYMENT.md](./DEPLOYMENT.md) for the browser-based Vercel and Reddit deployment steps.


## Interface, responsive layout and accessibility

The expanded game keeps the PRD's vertical sequence at every width: Home and status HUD, round heading, split Target/Your Mix arena, Studio mixer, and full-width action. The Home control is the first item on the left of the active-game and reveal HUDs, and remains at the left edge of the results header. Layout spacing uses a consistent vertical rhythm; shorter viewports can scroll rather than squeezing or clipping controls. The inter-round result remains player-controlled: no next-round countdown runs during the reveal, and choosing **Next swatch** starts the next 12-second timer.

Inter is the single font family with system fallbacks. Dark and light themes use blue selection, focus, and progress accents rather than gold text highlighting. The client includes a skip link, labelled buttons and sliders, keyboard interaction, a visible focus outline, screen-reader announcements at meaningful timer thresholds, reduced-motion handling, and high-contrast/forced-colour support. This is an accessibility implementation, not a formal WCAG certification; manual testing with VoiceOver, TalkBack, desktop screen readers, and the actual Reddit webview remains necessary.

The mixer starts in **Sliders** mode unless the player previously selected **Palette**. The Palette is a single two-axis colour field: hue runs across the full spectrum from left to right, while lightness moves from white through vivid colour to black from top to bottom. It contains no separate hue strip, no visible slider, and no hidden range inputs. Palette mode uses 100% saturation; switching to **Sliders** exposes all three HSL controls so the player can adjust saturation or fine-tune the colour. Switching into palette mode sets saturation to 100% while keeping hue, lightness, and the round timer; the selection is remembered in the current browser. The square field supports pointer/touch input, keyboard arrows, visible focus, and an accessible value announcement.
