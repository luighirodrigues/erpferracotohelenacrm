import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer, type Server } from "node:http";
import type { FollowUpRunner } from "../follow-up-runner.js";
import { FollowUpAlreadyRunningError } from "../follow-up-runner.js";
import { FollowUpRequestValidationError, parseFollowUpRunRequest } from "../follow-up-request.js";
import { ingestFlwWebhook } from "../flw/flw-webhook-ingest.js";
import type { FlwRawRepository } from "../flw/types.js";
import type { AutomationConfig } from "../types.js";

export type HttpServerDeps = {
  config: AutomationConfig;
  flwRawRepository: FlwRawRepository;
  followUpRunner: FollowUpRunner;
};

export function createHttpServer(deps: HttpServerDeps): Server {
  return createServer(async (req, res) => {
    try {
      await handleRequest(req, res, deps);
    } catch (error) {
      console.error("Unhandled HTTP error", error);
      sendJson(res, 500, { error: "Internal server error" });
    }
  });
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse, deps: HttpServerDeps): Promise<void> {
  const method = req.method ?? "GET";
  const pathname = getPathname(req.url ?? "/");

  const flwMatch = pathname.match(/^\/webhooks\/flw\/([^/]+)$/);
  if (method === "POST" && flwMatch) {
    await handleFlwWebhook(req, res, deps, decodeURIComponent(flwMatch[1]!));
    return;
  }

  if (method === "POST" && pathname === "/internal/follow-ups/run") {
    await handleFollowUpRun(req, res, deps);
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

async function handleFlwWebhook(
  req: IncomingMessage,
  res: ServerResponse,
  deps: HttpServerDeps,
  clientId: string
): Promise<void> {
  if (deps.config.flwWebhookSecret) {
    const secret = req.headers["x-flw-webhook-secret"];

    if (secret !== deps.config.flwWebhookSecret) {
      console.warn("FLW webhook auth failed", { clientId });
      sendJson(res, 401, { error: "Invalid FLW webhook secret" });
      return;
    }
  }

  const payload = await readJsonBody(req);
  console.info("FLW webhook received", { clientId, event: payload.eventType ?? payload.event });

  const result = await ingestFlwWebhook({
    clientId,
    payload,
    rawRepository: deps.flwRawRepository
  });

  sendJson(res, 202, result);
}

async function handleFollowUpRun(req: IncomingMessage, res: ServerResponse, deps: HttpServerDeps): Promise<void> {
  const jobKey = req.headers["x-job-key"];

  if (!jobKey) {
    sendJson(res, 401, { error: "Missing X-Job-Key header" });
    return;
  }

  if (jobKey !== deps.config.internalJobKey) {
    sendJson(res, 401, { error: "Invalid X-Job-Key" });
    return;
  }

  let body: Record<string, unknown>;

  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error instanceof Error ? error.message : "Invalid JSON body" });
    return;
  }

  try {
    const options = parseFollowUpRunRequest(body);
    const result = await deps.followUpRunner.run(options);
    sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof FollowUpRequestValidationError) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    if (error instanceof FollowUpAlreadyRunningError) {
      sendJson(res, 409, { error: error.message });
      return;
    }

    throw error;
  }
}

function getPathname(url: string): string {
  return url.split("?")[0] ?? "/";
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();

  if (!raw) {
    return {};
  }

  const parsed = JSON.parse(raw) as unknown;

  if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Request body must be a JSON object");
  }

  return parsed as Record<string, unknown>;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload)
  });
  res.end(payload);
}
