import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { context, createServer, getServerPort, redis, reddit, settings } from "@devvit/web/server";
import { averageLab, colourAccuracy, hexToLab, labToHex } from "../shared/colors";
import { formatShareText } from "../shared/shareText";
import { appendAchievementFlair } from "../shared/userFlair";
import type {
  ApiError,
  CrowdAggregate,
  DailyPuzzle,
  GameResponse,
  InitResponse,
  RoundResult,
  SessionState,
  UserProfile,
} from "../shared/types";
import culturalColors from "../../assets/cultural_colors.json";
import fridayPalettes from "../../assets/friday_palettes.json";
import { telemetryRoutes } from "./routes/telemetry";
import { generateDailyPuzzle, issueNumberForDate } from "./services/puzzleGen";

const app = new Hono();
app.route("/api/telemetry", telemetryRoutes);
const ROUND_TIME_MS = 12_000;
const EMPTY_CROWD: CrowdAggregate = { sumL: 0, sumA: 0, sumB: 0, count: 0 };
const FLAIR_PRESENTATION: Record<string, { backgroundColor: string; textColor: "dark" | "light" }> = {
  "95% Club": { backgroundColor: "#E9C46A", textColor: "dark" },
  "7-Day Streak": { backgroundColor: "#E76F51", textColor: "light" },
  "Eagle Eye": { backgroundColor: "#457B9D", textColor: "light" },
};

type RedditPostId = `t3_${string}`;

interface RequestIdentity {
  postId: RedditPostId;
  userId: string;
  username: string;
  subredditName: string;
  date: string;
  issueNumber: number;
  isArchive: boolean;
}

interface DailyStats {
  completedCount: number;
  scoreSum: number;
}

interface GameContext {
  identity: RequestIdentity;
  puzzle: DailyPuzzle;
  sessionKey: string;
  profileKey: string;
  leaderboardKey: string;
  participantKey: string;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00.000Z`));
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function emptyProfile(): UserProfile {
  return { streak: 0, maxStreak: 0, lastCompletedDate: null, unlockedFlairs: [], equippedFlairs: [] };
}

function emptySession(identity: RequestIdentity): SessionState {
  return {
    postId: identity.postId,
    userId: identity.userId,
    date: identity.date,
    issueNumber: identity.issueNumber,
    isArchive: identity.isArchive,
    status: "UNSTARTED",
    currentRound: 1,
    roundStartedAt: null,
    rounds: [],
    totalScore: 0,
    hasCommented: false,
    startedAt: null,
    completedAt: null,
    earnedFlairs: [],
    equippedFlairs: [],
    percentile: null,
    playerCount: 0,
    streak: 0,
    maxStreak: 0,
  };
}

function getPostDataDate(): { date: string; issueNumber: number } {
  const postData = (context.postData ?? {}) as Record<string, unknown>;
  const date = isDateString(postData.date) ? postData.date : todayUtc();
  const issueFromPost = Number(postData.issueNumber);
  return {
    date,
    issueNumber: Number.isInteger(issueFromPost) && issueFromPost > 0 ? issueFromPost : issueNumberForDate(date),
  };
}

async function getRequestIdentity(): Promise<RequestIdentity> {
  const rawPostId = context.postId;
  if (!rawPostId?.startsWith("t3_")) throw new Error("This game must be opened from a Kolorly post.");
  const postId = rawPostId as RedditPostId;

  const user = await reddit.getCurrentUser();
  const username = user?.username;
  const userId = user?.id;
  if (!userId || !username) throw new Error("Please sign in to Reddit to play Kolorly.");

  const subredditName = context.subredditName ?? (await reddit.getCurrentSubreddit()).name;
  if (!subredditName) throw new Error("Kolorly could not identify this subreddit installation.");

  const postDate = getPostDataDate();
  return {
    postId,
    userId,
    username,
    subredditName,
    date: postDate.date,
    issueNumber: postDate.issueNumber,
    isArchive: postDate.date < todayUtc(),
  };
}

async function getPuzzle(date: string, issueNumber: number): Promise<DailyPuzzle> {
  const salt = (await settings.get<string>("puzzleSalt"))?.trim();
  if (!salt) throw new Error("Kolorly is waiting for its app secret. The developer must set puzzleSalt before the first round can begin.");

  const key = `kolorly:puzzle:${date}`;
  const cached = await redis.get(key);
  if (cached) return parseJson<DailyPuzzle>(cached, generateFallbackPuzzle(date, issueNumber, salt));

  const generated = generateDailyPuzzle(date, salt, culturalColors, fridayPalettes);
  generated.issueNumber = issueNumber;
  await redis.set(key, JSON.stringify(generated));
  return generated;
}

function generateFallbackPuzzle(date: string, issueNumber: number, salt: string): DailyPuzzle {
  // A corrupt cache should not take the post offline; regenerate with the configured app-global secret.
  const safe = generateDailyPuzzle(date, salt, culturalColors, fridayPalettes);
  safe.issueNumber = issueNumber;
  return safe;
}

async function getGameContext(): Promise<GameContext> {
  const identity = await getRequestIdentity();
  const puzzle = await getPuzzle(identity.date, identity.issueNumber);
  const sessionKey = `kolorly:session:${identity.postId}:${identity.userId}`;
  return {
    identity,
    puzzle,
    sessionKey,
    profileKey: `kolorly:user:${identity.userId}`,
    leaderboardKey: `kolorly:lb:${identity.date}`,
    participantKey: `kolorly:participants:${identity.date}`,
  };
}

async function getSession(key: string, identity: RequestIdentity): Promise<SessionState> {
  return parseJson<SessionState>(await redis.get(key), emptySession(identity));
}

async function getProfile(key: string): Promise<UserProfile> {
  return parseJson<UserProfile>(await redis.get(key), emptyProfile());
}

async function getCrowd(key: string): Promise<CrowdAggregate> {
  return parseJson<CrowdAggregate>(await redis.get(key), EMPTY_CROWD);
}

function getCrowdKey(date: string, round: number): string {
  return `kolorly:crowd:${date}:${round}`;
}

async function getDailyStats(date: string): Promise<DailyStats> {
  return parseJson<DailyStats>(await redis.get(`kolorly:stats:${date}`), { completedCount: 0, scoreSum: 0 });
}

/**
 * Serialize per-installation daily state mutations.
 *
 * Devvit 0.15.6's TxClientLike is a queued command builder: transaction.get()
 * returns the transaction client, not the stored value. Read/modify/write logic
 * therefore uses a short-lived Redis SET NX lock, while write batches remain
 * grouped in MULTI/EXEC where more than one key must change together.
 */
const MUTATION_LOCK_LEASE_MS = 30_000;
const MUTATION_LOCK_WAIT_MS = 5_000;

async function withMutationLock<T>(date: string, operation: () => Promise<T>): Promise<T> {
  const lockKey = `kolorly:mutation-lock:${date}`;
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + MUTATION_LOCK_WAIT_MS;
  let acquired = false;

  while (Date.now() <= deadline) {
    const result = await redis.set(lockKey, token, {
      nx: true,
      expiration: new Date(Date.now() + MUTATION_LOCK_LEASE_MS),
    });
    if (result === "OK") {
      acquired = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  if (!acquired) {
    throw new Error("Kolorly is processing another update. Please try again in a moment.");
  }

  try {
    return await operation();
  } finally {
    // Check ownership before release. The generous lease keeps normal game
    // mutations well inside the expiration window and avoids deleting another
    // request's lock if this request was unexpectedly delayed.
    try {
      if (await redis.get(lockKey) === token) await redis.del(lockKey);
    } catch (error) {
      console.warn("[kolorly] could not release mutation lock; it will expire automatically", error);
    }
  }
}

function sessionToGameResponse(session: SessionState, puzzle: DailyPuzzle, notice?: string): GameResponse {
  const revealPending = session.status === "IN_PROGRESS" && session.roundStartedAt === null && session.rounds.length > 0;
  const round = session.status === "COMPLETED" || revealPending ? null : puzzle.rounds[session.currentRound - 1] ?? null;
  return {
    ok: true,
    date: session.date,
    issueNumber: session.issueNumber,
    isArchive: session.isArchive,
    status: session.status,
    currentRound: session.currentRound,
    roundStartedAt: session.roundStartedAt,
    round,
    totalScore: session.totalScore,
    rounds: session.rounds,
    streak: session.streak,
    maxStreak: session.maxStreak,
    earnedFlairs: session.earnedFlairs,
    equippedFlairs: session.equippedFlairs,
    percentile: session.percentile,
    playerCount: session.playerCount,
    hasCommented: session.hasCommented,
    ...(notice ? { notice } : {}),
  };
}

async function getInitPayload(game: GameContext): Promise<InitResponse> {
  const [session, profile, stats, playedToday, playerCount] = await Promise.all([
    getSession(game.sessionKey, game.identity),
    getProfile(game.profileKey),
    getDailyStats(game.identity.date),
    redis.zCard(game.participantKey),
    redis.zCard(game.leaderboardKey),
  ]);

  const averageAccuracyPct = stats.completedCount > 0
    ? Number((stats.scoreSum / stats.completedCount / 50).toFixed(1))
    : null;

  return {
    ok: true,
    date: game.identity.date,
    issueNumber: game.identity.issueNumber,
    isArchive: game.identity.isArchive,
    status: session.status,
    currentRound: session.currentRound,
    totalScore: session.totalScore,
    streak: profile.streak,
    maxStreak: profile.maxStreak,
    playedToday,
    averageAccuracyPct,
    playerCount,
    percentile: session.percentile,
    hasCommented: session.hasCommented,
    heroLightness: game.puzzle.heroLightness,
  };
}

async function startRound(game: GameContext, advance = false): Promise<{ session: SessionState; notice?: string }> {
  const { sessionKey, identity } = game;
  return withMutationLock(identity.date, async () => {
    let notice: string | undefined;
    let shouldAdvance = advance;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await getSession(sessionKey, identity);

      if (current.status === "COMPLETED") return { session: current, notice };

      if (
        current.status === "IN_PROGRESS" &&
        current.roundStartedAt === null &&
        current.rounds.length > 0 &&
        !shouldAdvance
      ) {
        return { session: current, notice };
      }

      if (
        current.status === "IN_PROGRESS" &&
        current.roundStartedAt !== null &&
        Date.now() - current.roundStartedAt >= ROUND_TIME_MS
      ) {
        await submitRoundUnderLock(game, "#808080", current.currentRound, true);
        notice = "A round timed out while you were away. Your next swatch is ready.";
        shouldAdvance = true;
        continue;
      }

      const next = { ...current };
      if (next.status === "UNSTARTED") {
        next.status = "IN_PROGRESS";
        next.startedAt = Date.now();
        next.currentRound = 1;
      }
      if (next.roundStartedAt === null) next.roundStartedAt = Date.now();

      await redis.set(sessionKey, JSON.stringify(next));
      await redis.zAdd(game.participantKey, { member: identity.userId, score: Date.now() });
      return { session: next, notice };
    }

    throw new Error("Kolorly could not start this round. Please try again.");
  });
}

async function submitRoundUnderLock(
  game: GameContext,
  submittedHex: string,
  expectedRound: number,
  forcedTimeout = false,
): Promise<{ session: SessionState; result: RoundResult }> {
  const { identity, puzzle, sessionKey, profileKey, leaderboardKey } = game;
  const session = await getSession(sessionKey, identity);
  if (session.currentRound !== expectedRound) {
    throw new Error("This swatch has already been submitted. Load the next one.");
  }
  if (session.status !== "IN_PROGRESS" || session.currentRound < 1 || session.currentRound > 5) {
    throw new Error("There is no active round to submit.");
  }
  if (session.roundStartedAt === null) {
    throw new Error("The round timer has not started. Return to the game and try again.");
  }

  const crowdKey = getCrowdKey(identity.date, session.currentRound);
  const statsKey = `kolorly:stats:${identity.date}`;
  const target = puzzle.rounds[session.currentRound - 1];
  const elapsed = Date.now() - session.roundStartedAt;
  const timedOut = forcedTimeout || elapsed >= ROUND_TIME_MS;
  const guessHex = submittedHex.toUpperCase();
  const measured = colourAccuracy(target.targetHex, guessHex);
  const accuracyPct = timedOut ? 0 : measured.accuracyPct;
  const roundScore = timedOut ? 0 : measured.roundScore;

  const crowd = await getCrowd(crowdKey);
  let nextCrowd = crowd;
  if (!timedOut && !identity.isArchive) {
    const lab = hexToLab(guessHex);
    nextCrowd = {
      sumL: crowd.sumL + lab.L,
      sumA: crowd.sumA + lab.a,
      sumB: crowd.sumB + lab.b,
      count: crowd.count + 1,
    };
  }
  const crowdMean = averageLab(nextCrowd);
  const crowdAvgHex = crowdMean ? labToHex(crowdMean) : "#808080";
  const crowdAccuracyPct = Number(colourAccuracy(target.targetHex, crowdAvgHex).accuracyPct.toFixed(1));

  const result: RoundResult = {
    round: session.currentRound,
    targetHex: target.targetHex,
    guessHex,
    deltaE: measured.deltaE,
    accuracyPct,
    roundScore,
    crowdAvgHex,
    crowdAccuracyPct,
    crowdCount: nextCrowd.count,
    ...(target.triviaTitle ? { triviaTitle: target.triviaTitle } : {}),
    ...(target.triviaNote ? { triviaNote: target.triviaNote } : {}),
    ...(timedOut ? { timedOut: true } : {}),
  };

  const nextSession: SessionState = {
    ...session,
    rounds: [...session.rounds, result],
    totalScore: session.totalScore + roundScore,
    currentRound: session.currentRound,
    roundStartedAt: null,
  };

  let nextProfile: UserProfile | null = null;
  let nextStats: DailyStats | null = null;
  if (session.currentRound === 5) {
    nextSession.status = "COMPLETED";
    nextSession.completedAt = Date.now();
    nextSession.currentRound = 5;
    if (!identity.isArchive) {
      const profile = await getProfile(profileKey);
      const yesterday = new Date(Date.parse(`${identity.date}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);
      const streak = profile.lastCompletedDate === identity.date
        ? profile.streak
        : profile.lastCompletedDate === yesterday ? profile.streak + 1 : 1;
      const unlocked = new Set(profile.unlockedFlairs);
      if (nextSession.totalScore >= 4_750) unlocked.add("95% Club");
      if (streak >= 7) unlocked.add("7-Day Streak");
      if (nextSession.rounds.every((round) => !round.timedOut && round.accuracyPct >= 95)) unlocked.add("Eagle Eye");
      nextProfile = {
        streak,
        maxStreak: Math.max(profile.maxStreak, streak),
        lastCompletedDate: identity.date,
        unlockedFlairs: [...unlocked],
        equippedFlairs: profile.equippedFlairs,
      };
      nextSession.streak = nextProfile.streak;
      nextSession.maxStreak = nextProfile.maxStreak;
      nextSession.earnedFlairs = nextProfile.unlockedFlairs;
      nextSession.equippedFlairs = nextProfile.equippedFlairs;
      const stats = await getDailyStats(identity.date);
      nextStats = { completedCount: stats.completedCount + 1, scoreSum: stats.scoreSum + nextSession.totalScore };
    }
  } else {
    nextSession.currentRound = session.currentRound + 1;
  }

  // All read/modify/write work is protected by withMutationLock. Use MULTI/EXEC
  // only for the grouped writes; TxClientLike.get() is a queued command and is
  // not a value-returning getter in the current SDK.
  const transaction = await redis.watch(sessionKey, crowdKey, profileKey, leaderboardKey, statsKey);
  await transaction.multi();
  await transaction.set(sessionKey, JSON.stringify(nextSession));
  if (!identity.isArchive && !timedOut) await transaction.set(crowdKey, JSON.stringify(nextCrowd));
  if (nextProfile) await transaction.set(profileKey, JSON.stringify(nextProfile));
  if (nextStats) {
    await transaction.set(statsKey, JSON.stringify(nextStats));
    await transaction.zAdd(leaderboardKey, { member: identity.userId, score: nextSession.totalScore });
  }
  await transaction.exec();

  if (nextSession.status === "COMPLETED" && !identity.isArchive) {
    const [count, rank] = await Promise.all([
      redis.zCard(leaderboardKey),
      redis.zRank(leaderboardKey, identity.userId),
    ]);
    nextSession.playerCount = count;
    nextSession.percentile = count > 0 && typeof rank === "number"
      ? Math.max(1, Math.ceil(((count - rank) / count) * 100))
      : null;
    await redis.set(sessionKey, JSON.stringify(nextSession));
  }

  return { session: nextSession, result };
}

async function submitRound(
  game: GameContext,
  submittedHex: string,
  expectedRound: number,
  forcedTimeout = false,
): Promise<{ session: SessionState; result: RoundResult }> {
  if (!/^#[0-9a-fA-F]{6}$/.test(submittedHex)) throw new Error("The submitted colour is not valid.");
  if (!Number.isInteger(expectedRound) || expectedRound < 1 || expectedRound > 5) {
    throw new Error("The submitted round number is not valid.");
  }
  return withMutationLock(game.identity.date, () =>
    submitRoundUnderLock(game, submittedHex, expectedRound, forcedTimeout),
  );
}

async function postDailyPuzzle(targetSubredditName?: string): Promise<{ created: boolean; postId?: string; issueNumber: number; date: string }> {
  const date = todayUtc();
  const issueNumber = issueNumberForDate(date);
  // A post can be created during the first install before the developer has set
  // the app secret. Do not cache a public/default puzzle during that interval.
  if ((await settings.get<string>("puzzleSalt"))?.trim()) await getPuzzle(date, issueNumber);
  const postKey = `kolorly:post:${date}`;
  const existing = await redis.get(postKey);
  if (existing && existing !== "PENDING") return { created: false, postId: existing, issueNumber, date };
  if (existing === "PENDING") return { created: false, issueNumber, date };

  // SET NX is the atomic claim operation; TxClientLike.get() cannot return a
  // value for an in-transaction read in Devvit 0.15.6.
  const claim = await redis.set(postKey, "PENDING", {
    nx: true,
    expiration: new Date(Date.now() + 5 * 60_000),
  });
  if (claim !== "OK") {
    const marker = await redis.get(postKey);
    return { created: false, ...(marker && marker !== "PENDING" ? { postId: marker } : {}), issueNumber, date };
  }

  try {
    const subredditName = targetSubredditName?.trim()
      || context.subredditName
      || (await reddit.getCurrentSubreddit()).name;
    if (!subredditName) {
      throw new Error("Devvit did not provide a subreddit for the initial Kolorly post.");
    }
    const post = await reddit.submitCustomPost({
      subredditName,
      title: `Kolorly #${String(issueNumber).padStart(3, "0")} — Today's Palette`,
      entry: "default",
      postData: { date, issueNumber, schemaVersion: 1 },
      textFallback: { text: "A five-round daily colour-mixing challenge. Open this post to play Kolorly." },
    });
    await redis.set(postKey, post.id);
    return { created: true, postId: post.id, issueNumber, date };
  } catch (error) {
    if (await redis.get(postKey) === "PENDING") await redis.del(postKey);
    throw error;
  }
}

function makeShareText(session: SessionState): string {
  return formatShareText(session);
}

app.get("/api/init", async (c) => {
  try {
    const game = await getGameContext();
    return c.json(await getInitPayload(game));
  } catch (error) {
    const body: ApiError = { ok: false, error: error instanceof Error ? error.message : "Unable to load Kolorly." };
    return c.json(body, 401);
  }
});

app.post("/api/round/start", async (c) => {
  try {
    const game = await getGameContext();
    const input = await c.req.json<{ advance?: boolean }>().catch(
      (): { advance?: boolean } => ({}),
    );
    const started = await startRound(game, input.advance === true);
    return c.json(sessionToGameResponse(started.session, game.puzzle, started.notice));
  } catch (error) {
    const body: ApiError = { ok: false, error: error instanceof Error ? error.message : "Unable to start the round." };
    return c.json(body, 400);
  }
});

app.post("/api/round/submit", async (c) => {
  try {
    const game = await getGameContext();
    const input = await c.req.json<{ guessHex?: string; round?: number }>();
    const guessHex = typeof input.guessHex === "string" ? input.guessHex : "";
    const submitted = await submitRound(game, guessHex, Number(input.round));
    const gameResponse = sessionToGameResponse(submitted.session, game.puzzle);
    const { ok: _ok, round: _round, ...session } = gameResponse;
    return c.json({ ok: true, result: submitted.result, session });
  } catch (error) {
    const body: ApiError = { ok: false, error: error instanceof Error ? error.message : "Unable to submit this colour." };
    return c.json(body, 400);
  }
});

app.post("/api/share", async (c) => {
  let game: GameContext | undefined;
  let reserved = false;
  try {
    game = await getGameContext();
    const reservation = await withMutationLock(game.identity.date, async () => {
      const current = await getSession(game!.sessionKey, game!.identity);
      if (current.status !== "COMPLETED") return { status: "incomplete" as const };
      if (current.hasCommented) return { status: "already-posted" as const };
      current.hasCommented = true;
      await redis.set(game!.sessionKey, JSON.stringify(current));
      return { status: "reserved" as const, session: current };
    });
    if (reservation.status === "incomplete") {
      return c.json<ApiError>({ ok: false, error: "Complete all five swatches before sharing your result." }, 409);
    }
    if (reservation.status === "already-posted") {
      return c.json({ ok: true, hasCommented: true, alreadyPosted: true });
    }
    reserved = true;

    const comment = await reddit.submitComment({ id: game.identity.postId, text: makeShareText(reservation.session), runAs: "USER" });
    return c.json({ ok: true, hasCommented: true, commentId: comment.id });
  } catch (error) {
    if (game && reserved) {
      await withMutationLock(game.identity.date, async () => {
        const current = await getSession(game!.sessionKey, game!.identity);
        current.hasCommented = false;
        await redis.set(game!.sessionKey, JSON.stringify(current));
      }).catch((unlockError) => {
        console.error("[kolorly] failed to release a reserved share after Reddit rejected the comment", unlockError);
      });
    }
    const body: ApiError = {
      ok: false,
      error: error instanceof Error
        ? `${error.message} You can still copy the result text from this screen.`
        : "Reddit could not post the comment. You can still copy your result text.",
    };
    return c.json(body, 502);
  }
});

app.post("/api/flair", async (c) => {
  try {
    const game = await getGameContext();
    const input = await c.req.json<{ flair?: string }>();
    const flair = typeof input.flair === "string" ? input.flair : "";
    const session = await getSession(game.sessionKey, game.identity);
    const profile = await getProfile(game.profileKey);
    if (!profile.unlockedFlairs.includes(flair) || !FLAIR_PRESENTATION[flair]) {
      return c.json<ApiError>({ ok: false, error: "That flair has not been unlocked on this account." }, 403);
    }

    const subreddit = await reddit.getCurrentSubreddit();
    if (!subreddit.userFlairsEnabled) {
      return c.json<ApiError>({ ok: false, error: "User flairs are disabled in this subreddit." }, 409);
    }

    // setUserFlair replaces the whole flair. Read the current value first and
    // carry its text and CSS class forward so Kolorly does not erase a member's
    // existing community identity.
    const currentFlairs = await subreddit.getUserFlair({ usernames: [game.identity.username] });
    const existingFlair = currentFlairs.users.find(
      (item) => item.user?.toLowerCase() === game.identity.username.toLowerCase(),
    );
    const nextFlairText = appendAchievementFlair(existingFlair?.flairText, flair);

    // Refuse the change rather than truncating somebody else's existing flair.
    if (nextFlairText === null) {
      return c.json<ApiError>({
        ok: false,
        error: "Your existing subreddit flair is too long to add a Kolorly achievement without removing part of it. Please ask a moderator to shorten it first.",
      }, 409);
    }

    await reddit.setUserFlair({
      subredditName: game.identity.subredditName,
      username: game.identity.username,
      text: nextFlairText,
      ...(existingFlair?.flairCssClass
        ? { cssClass: existingFlair.flairCssClass }
        : {
            backgroundColor: FLAIR_PRESENTATION[flair].backgroundColor,
            textColor: FLAIR_PRESENTATION[flair].textColor,
          }),
    });
    profile.equippedFlairs = [...new Set([...profile.equippedFlairs, flair])];
    session.equippedFlairs = profile.equippedFlairs;
    await Promise.all([
      redis.set(game.profileKey, JSON.stringify(profile)),
      redis.set(game.sessionKey, JSON.stringify(session)),
    ]);
    return c.json({ ok: true, equippedFlairs: profile.equippedFlairs });
  } catch (error) {
    const body: ApiError = {
      ok: false,
      error: error instanceof Error
        ? `Flair could not be equipped. The app may need moderator access or the subreddit may restrict user flair. (${error.message})`
        : "Flair could not be equipped. The subreddit may restrict user flair.",
    };
    return c.json(body, 403);
  }
});

app.post("/internal/scheduler/daily-drop", async (c) => {
  try {
    const result = await postDailyPuzzle();
    return c.json({ status: "ok", ...result });
  } catch (error) {
    console.error("[kolorly] daily drop failed", error);
    return c.json({ status: "error", message: error instanceof Error ? error.message : "Daily drop failed." }, 500);
  }
});

app.post("/internal/triggers/on-app-install", async (c) => {
  // The lifecycle payload is the most reliable source of the installation's
  // subreddit. It is optional in Reddit's event contract, so retain the
  // request-context fallback for older/partial payloads.
  const payload = await c.req.json<{ subreddit?: { name?: unknown } }>().catch(
    (): { subreddit?: { name?: unknown } } => ({}),
  );
  const targetSubredditName = typeof payload.subreddit?.name === "string"
    ? payload.subreddit.name
    : undefined;

  console.info("[kolorly] onAppInstall received", {
    subredditName: targetSubredditName ?? "resolved from request context",
  });

  try {
    const result = await postDailyPuzzle(targetSubredditName);
    console.info("[kolorly] onAppInstall initialization completed", result);
    return c.json({ status: "ok", ...result });
  } catch (error) {
    const detail = error instanceof Error
      ? `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ""}`
      : String(error);
    console.error("[kolorly] initial post creation deferred; app installation will continue", detail, error instanceof Error ? error.cause : undefined);

    // Creating the first daily post is best-effort. A transient Reddit/Redis
    // failure must not roll back an otherwise valid app installation. The
    // moderator menu action remains available to create today's post manually.
    return c.json({
      status: "installed-post-deferred",
      created: false,
      message: "Kolorly installed, but the first daily post could not be created. A moderator can use the Create today's Kolorly post menu action to retry.",
    });
  }
});

app.post("/internal/menu/create-daily-post", async (c) => {
  try {
    const result = await postDailyPuzzle();
    return c.json({ status: "ok", message: result.created ? "Today's Kolorly post was created." : "Today's Kolorly post already exists.", ...result });
  } catch (error) {
    console.error("[kolorly] moderator post creation failed", error);
    return c.json({ status: "error", message: error instanceof Error ? error.message : "Post creation failed." }, 500);
  }
});

app.onError((error, c) => {
  console.error("[kolorly] unhandled server error", error);
  return c.json({ ok: false, error: "Kolorly hit an unexpected server error. Please try again." }, 500);
});

// Devvit's createServer adapter is required: it binds each incoming request to
// the AsyncLocalStorage context used by `context`, `reddit`, `redis`, and
// `settings`. Exporting a bare Hono app leaves those APIs without request
// context, which causes lifecycle triggers such as OnAppInstall to fail.
const server = serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
server.on("error", (error) => {
  console.error(`[kolorly] server error: ${error.stack ?? error.message}`);
});
