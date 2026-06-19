import {
  extractFlwWebhookContent,
  isFlwMessageContent,
  isFlwSessionContent,
  resolveFlwWebhookEventType
} from "./flw-webhook-payload.js";
import type { FlwMessageDto, FlwRawRepository, FlwSessionDto, FlwWebhookIngestResult } from "./types.js";

const WEBHOOK_SOURCE = "webhook";

const SUPPORTED_EVENTS = new Set([
  "SESSION_NEW",
  "SESSION_UPDATE",
  "SESSION_COMPLETE",
  "MESSAGE_RECEIVED",
  "MESSAGE_SENT",
  "MESSAGE_UPDATED"
]);

export async function ingestFlwWebhook(input: {
  clientId: string;
  payload: Record<string, unknown>;
  rawRepository: FlwRawRepository;
}): Promise<FlwWebhookIngestResult> {
  const event = resolveFlwWebhookEventType(input.payload);

  if (!SUPPORTED_EVENTS.has(event)) {
    console.info("FLW webhook ignored", { clientId: input.clientId, event });

    return {
      accepted: false,
      event,
      storedSession: false,
      storedMessage: false
    };
  }

  const session = extractSession(input.payload, event);
  const message = extractMessage(input.payload, event);
  let storedSession = false;
  let storedMessage = false;

  if (session != null) {
    await input.rawRepository.upsertSession({
      clientId: input.clientId,
      session,
      source: WEBHOOK_SOURCE
    });
    storedSession = true;
    console.info("FLW webhook stored session", {
      clientId: input.clientId,
      event,
      sessionId: session.id
    });
  }

  if (message != null) {
    await input.rawRepository.upsertMessage({
      clientId: input.clientId,
      message,
      source: WEBHOOK_SOURCE
    });
    storedMessage = true;
    console.info("FLW webhook stored message", {
      clientId: input.clientId,
      event,
      messageId: message.id,
      sessionId: message.sessionId
    });
  }

  if (session == null && message == null) {
    console.warn("FLW webhook had no extractable content", { clientId: input.clientId, event });
  }

  return {
    accepted: true,
    event,
    storedSession,
    storedMessage
  };
}

function extractSession(payload: Record<string, unknown>, event: string): FlwSessionDto | null {
  const content = extractFlwWebhookContent(payload);
  const nestedSession = payload.session;

  const candidate =
    (nestedSession != null && typeof nestedSession === "object"
      ? (nestedSession as Record<string, unknown>)
      : null) ??
    (event.startsWith("SESSION_") && isFlwSessionContent(content) ? content : null) ??
    (isFlwSessionContent(content) ? content : null);

  if (candidate == null || !isFlwSessionContent(candidate)) {
    return null;
  }

  return mapSession(candidate);
}

function extractMessage(payload: Record<string, unknown>, event: string): FlwMessageDto | null {
  const content = extractFlwWebhookContent(payload);
  const nestedMessage = payload.message;

  const candidate =
    (nestedMessage != null && typeof nestedMessage === "object"
      ? (nestedMessage as Record<string, unknown>)
      : null) ??
    (event.startsWith("MESSAGE_") && isFlwMessageContent(content) ? content : null) ??
    (isFlwMessageContent(content) ? content : null);

  if (candidate == null || !isFlwMessageContent(candidate)) {
    return null;
  }

  return mapMessage(candidate);
}

function mapSession(candidate: Record<string, unknown>): FlwSessionDto {
  return {
    id: candidate.id as string,
    startAt: candidate.startAt as string,
    endAt: typeof candidate.endAt === "string" ? candidate.endAt : null,
    contactId: typeof candidate.contactId === "string" ? candidate.contactId : null,
    userId: typeof candidate.userId === "string" ? candidate.userId : null,
    agentDetails:
      candidate.agentDetails && typeof candidate.agentDetails === "object"
        ? (candidate.agentDetails as FlwSessionDto["agentDetails"])
        : null,
    status: typeof candidate.status === "string" ? candidate.status : "UNDEFINED",
    departmentId: typeof candidate.departmentId === "string" ? candidate.departmentId : null
  };
}

function mapMessage(candidate: Record<string, unknown>): FlwMessageDto {
  return {
    id: candidate.id as string,
    sessionId: candidate.sessionId as string,
    direction: typeof candidate.direction === "string" ? candidate.direction : "TO_HUB",
    origin: typeof candidate.origin === "string" ? candidate.origin : "DEFAULT",
    type: typeof candidate.type === "string" ? candidate.type : "TEXT",
    text: typeof candidate.text === "string" ? candidate.text : null,
    userId: typeof candidate.userId === "string" ? candidate.userId : null,
    createdAt: candidate.createdAt as string,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : String(candidate.createdAt),
    details:
      candidate.details && typeof candidate.details === "object"
        ? (candidate.details as FlwMessageDto["details"])
        : null
  };
}
