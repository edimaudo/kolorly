/**
 * Journeys use the official Devvit client telemetry API. The matching server
 * endpoints are implemented as native Hono handlers under /api/telemetry,
 * avoiding the Express-only createTelemetryRouter adapter.
 */
import { telemetry } from "@devvit/analytics/client/reddit";

interface EventReceipt {
  receipt?: { status?: string; message?: string };
}

function reportReceipt(eventName: string, result: unknown): void {
  const receipt = (result as EventReceipt | undefined)?.receipt;
  if (!receipt) return;
  if (receipt.status === "JOURNEY_RECEIPT_VALID") {
    console.debug(`[kolorly] ${eventName}: recorded`);
    return;
  }
  console.warn(`[kolorly] ${eventName}: ${receipt.status ?? "unknown receipt"} — ${receipt.message ?? "No receipt message."}`);
}

export async function markAppReady(): Promise<void> {
  try {
    const result = await telemetry.appReady();
    reportReceipt("App.Ready", result);
  } catch (error) {
    console.debug("[kolorly] App.Ready telemetry request was unavailable", error);
  }
}

export async function startJourney(): Promise<void> {
  try {
    const result = await telemetry.startJourney();
    reportReceipt("Journey.Start", result);
  } catch (error) {
    console.debug("[kolorly] Journey.Start telemetry request was unavailable", error);
  }
}

export async function recordProgress(progress: number, action = "swatch_locked"): Promise<void> {
  try {
    const result = await telemetry.progress({ progress, action });
    reportReceipt("Journey.Progress", result);
  } catch (error) {
    console.debug("[kolorly] Journey.Progress telemetry request was unavailable", error);
  }
}

export async function recordInteraction(action: "result_swatch_opened" | "share_result" | "flair_equipped" | "mixer_mode_palette" | "mixer_mode_sliders"): Promise<void> {
  try {
    const result = await telemetry.interaction({ action });
    reportReceipt("Journey.Interaction", result);
  } catch (error) {
    console.debug("[kolorly] Journey.Interaction telemetry request was unavailable", error);
  }
}

export async function endJourney(score: number): Promise<void> {
  try {
    const result = await telemetry.endJourney({ complete: true, game: { win: true, score } });
    reportReceipt("Journey.End", result);
  } catch (error) {
    console.debug("[kolorly] Journey.End telemetry request was unavailable", error);
  }
}
