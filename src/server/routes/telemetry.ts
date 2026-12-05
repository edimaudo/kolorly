import { context } from "@devvit/web/server";
import {
  JourneyReceiptStatus as ProtoJourneyReceiptStatus,
  type JourneyReceipt as ProtoJourneyReceipt,
} from "@devvit/protos/json/devvit/plugin/telemetry/telemetry.js";
import {
  TelemetryPluginDefinition,
  type TelemetryPlugin,
} from "@devvit/protos/types/devvit/plugin/telemetry/telemetry.js";
import { getDevvitConfig } from "@devvit/shared-types/server/get-devvit-config.js";
import { Hono } from "hono";

type ReceiptStatus =
  | "JOURNEY_RECEIPT_VALID"
  | "JOURNEY_RECEIPT_DENIED_NOT_ALLOWLISTED"
  | "JOURNEY_RECEIPT_DENIED_RATE_LIMITED"
  | "JOURNEY_RECEIPT_DENIED_DUPLICATE"
  | "JOURNEY_RECEIPT_INVALID"
  | "JOURNEY_RECEIPT_DENIED_DISABLED"
  | "JOURNEY_RECEIPT_DENIED_PLAYTEST"
  | "JOURNEY_RECEIPT_UNSPECIFIED";

type JourneyReceipt = { status: ReceiptStatus; message: string };

const UNSPECIFIED_RECEIPT: JourneyReceipt = {
  status: "JOURNEY_RECEIPT_UNSPECIFIED",
  message: "Telemetry status could not be confirmed.",
};

function mapReceiptStatus(status: ProtoJourneyReceiptStatus | undefined): ReceiptStatus {
  switch (status) {
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_VALID:
      return "JOURNEY_RECEIPT_VALID";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_NOT_ALLOWLISTED:
      return "JOURNEY_RECEIPT_DENIED_NOT_ALLOWLISTED";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_RATE_LIMITED:
      return "JOURNEY_RECEIPT_DENIED_RATE_LIMITED";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_DUPLICATE:
      return "JOURNEY_RECEIPT_DENIED_DUPLICATE";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_INVALID:
      return "JOURNEY_RECEIPT_INVALID";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_DISABLED:
      return "JOURNEY_RECEIPT_DENIED_DISABLED";
    case ProtoJourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_PLAYTEST:
      return "JOURNEY_RECEIPT_DENIED_PLAYTEST";
    default:
      return "JOURNEY_RECEIPT_UNSPECIFIED";
  }
}

function toReceipt(raw: ProtoJourneyReceipt | undefined): JourneyReceipt {
  if (!raw) return UNSPECIFIED_RECEIPT;
  return { status: mapReceiptStatus(raw.status), message: raw.message ?? "" };
}

function getTelemetryClient(): TelemetryPlugin {
  return getDevvitConfig().use<TelemetryPlugin>(TelemetryPluginDefinition);
}

/**
 * Hono-native adapter for Devvit Journeys. The SDK's createTelemetryRouter()
 * adapter is Express-specific, so this route calls the Devvit telemetry plugin
 * directly while preserving the endpoint contract used by the SDK client.
 */
export const telemetryRoutes = new Hono();

telemetryRoutes.post("/journey/app-ready", async (c) => {
  try {
    const result = await getTelemetryClient().AppReady(
      { startupTimeMs: Math.round(performance.now()) },
      context.metadata,
    );
    return c.json({ receipt: toReceipt(result.receipt) });
  } catch (error) {
    console.warn("[kolorly] App.Ready telemetry failed", error);
    return c.json({ receipt: UNSPECIFIED_RECEIPT });
  }
});

telemetryRoutes.post("/journey/start", async (c) => {
  try {
    const result = await getTelemetryClient().StartJourney({}, context.metadata);
    return c.json({ journeyId: result.journeyId ?? "", receipt: toReceipt(result.receipt) });
  } catch (error) {
    console.warn("[kolorly] Journey.Start telemetry failed", error);
    return c.json({ journeyId: "", receipt: UNSPECIFIED_RECEIPT });
  }
});

telemetryRoutes.post("/journey/progress", async (c) => {
  try {
    const body = await c.req.json<{
      journeyId?: string;
      progress?: number;
      action?: string;
      actionDetails?: string;
    }>();
    if (!body.journeyId || typeof body.progress !== "number" || !Number.isFinite(body.progress)) {
      return c.json({ error: "journeyId and a numeric progress value are required", receipt: UNSPECIFIED_RECEIPT }, 400);
    }

    const result = await getTelemetryClient().JourneyProgress(
      {
        journeyId: body.journeyId,
        progress: Math.max(0, Math.min(1, body.progress)),
        ...(body.action !== undefined ? { action: body.action } : {}),
        ...(body.actionDetails !== undefined ? { actionDetails: body.actionDetails } : {}),
      },
      context.metadata,
    );
    return c.json({
      receipt: toReceipt(result.receipt),
      shouldNotifyClient: result.shouldNotifyClient === true,
    });
  } catch (error) {
    console.warn("[kolorly] Journey.Progress telemetry failed", error);
    return c.json({ receipt: UNSPECIFIED_RECEIPT, shouldNotifyClient: false });
  }
});

telemetryRoutes.post("/journey/interaction", async (c) => {
  try {
    const body = await c.req.json<{
      journeyId?: string;
      action?: string;
      actionDetails?: string;
    }>();
    if (!body.action) {
      return c.json({ error: "action is required", receipt: UNSPECIFIED_RECEIPT }, 400);
    }

    const result = await getTelemetryClient().JourneyInteraction(
      {
        journeyId: body.journeyId ?? "",
        action: body.action,
        actionDetails: body.actionDetails ?? "",
      },
      context.metadata,
    );
    return c.json({ receipt: toReceipt(result.receipt) });
  } catch (error) {
    console.warn("[kolorly] Journey.Interaction telemetry failed", error);
    return c.json({ receipt: UNSPECIFIED_RECEIPT });
  }
});

telemetryRoutes.post("/journey/end", async (c) => {
  try {
    const body = await c.req.json<{
      journeyId?: string;
      complete?: boolean;
      game?: { win?: boolean; score?: number };
    }>();
    if (!body.journeyId) {
      return c.json({ error: "journeyId is required", receipt: UNSPECIFIED_RECEIPT }, 400);
    }

    const result = await getTelemetryClient().EndJourney(
      {
        journeyId: body.journeyId,
        complete: body.complete !== false,
        ...(body.game
          ? { game: { win: body.game.win === true, score: Number(body.game.score ?? 0) } }
          : {}),
      },
      context.metadata,
    );
    return c.json({
      receipt: toReceipt(result.receipt),
      shouldNotifyClient: result.shouldNotifyClient === true,
    });
  } catch (error) {
    console.warn("[kolorly] Journey.End telemetry failed", error);
    return c.json({ receipt: UNSPECIFIED_RECEIPT, shouldNotifyClient: false });
  }
});
