import { describe, expect, it, vi } from "vitest";
import { handleRequest } from "../src/http/server.js";
import type { AutomationConfig, FollowUpRunOptions } from "../src/types.js";

function createConfig(overrides: Partial<AutomationConfig> = {}): AutomationConfig {
  return {
    databaseUrl: "postgres://example",
    httpPort: 8080,
    flwWebhookSecret: "webhook-secret",
    internalJobKey: "job-secret",
    crmApiBaseUrl: "https://api.wts.chat/crm",
    coreApiBaseUrl: "https://api.wts.chat/core",
    crmBearerToken: "token",
    crmPanelTitle: "Follow Up",
    crmStepTitle: "Leads",
    timezone: "America/Sao_Paulo",
    budgetSchema: "raw",
    budgetTable: "ferraco_budgets",
    budgetIdColumn: "dav_id",
    budgetStatusColumn: "status",
    budgetOpeningDateColumn: "opening_date",
    budgetOpeningTimeColumn: "opening_time",
    budgetSentAtColumn: "sent_dkw_at",
    budgetOpenStatus: "OPEN",
    budgetOpeningRangeStart: "2026-06-01",
    budgetOpeningRangeEnd: "2026-06-30",
    budgetContactPhoneColumns: ["cell_phone", "phone"],
    budgetLimit: 10,
    crmCustomFieldDav: "dav",
    crmCustomFieldDate: "data-da-dav",
    crmCustomFieldTime: "hora",
    crmCustomFieldPhone: "telefone",
    crmCustomFieldBuyer: "nome-do-comprador",
    crmCustomFieldSeller: "vendedor",
    ...overrides
  };
}

async function invokeRequest(args: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  config?: AutomationConfig;
  followUpRunner?: {
    isRunning: () => boolean;
    run: (options: FollowUpRunOptions) => Promise<{ processed: number; created: number; failed: number; skipped: number }>;
  };
}) {
  const chunks = args.body ? [Buffer.from(args.body)] : [];
  let chunkIndex = 0;

  const req = {
    method: args.method,
    url: args.url,
    headers: args.headers ?? {},
    async *[Symbol.asyncIterator]() {
      while (chunkIndex < chunks.length) {
        yield chunks[chunkIndex]!;
        chunkIndex += 1;
      }
    }
  };

  let statusCode = 0;
  let responseBody = "";

  const res = {
    writeHead(code: number) {
      statusCode = code;
    },
    end(body?: string) {
      responseBody = body ?? "";
    }
  };

  await handleRequest(req as never, res as never, {
    config: args.config ?? createConfig(),
    flwRawRepository: {
      upsertSession: vi.fn().mockResolvedValue(undefined),
      upsertMessage: vi.fn().mockResolvedValue(undefined)
    },
    followUpRunner: args.followUpRunner ?? {
      isRunning: () => false,
      run: vi.fn().mockResolvedValue({ processed: 1, created: 1, failed: 0, skipped: 0 })
    }
  });

  return {
    statusCode,
    body: responseBody ? (JSON.parse(responseBody) as unknown) : null
  };
}

describe("handleRequest", () => {
  it("accepts FLW webhook payloads with valid secret", async () => {
    const response = await invokeRequest({
      method: "POST",
      url: "/webhooks/flw/ferracosul",
      headers: {
        "x-flw-webhook-secret": "webhook-secret"
      },
      body: JSON.stringify({
        eventType: "MESSAGE_RECEIVED",
        content: {
          id: "message-1",
          sessionId: "session-1",
          createdAt: "2026-06-01T10:01:00.000Z"
        }
      })
    });

    expect(response.statusCode).toBe(202);
    expect(response.body).toEqual(
      expect.objectContaining({
        accepted: true,
        event: "MESSAGE_RECEIVED",
        storedMessage: true
      })
    );
  });

  it("rejects FLW webhook payloads with invalid secret", async () => {
    const response = await invokeRequest({
      method: "POST",
      url: "/webhooks/flw/ferracosul",
      headers: {
        "x-flw-webhook-secret": "wrong-secret"
      },
      body: JSON.stringify({ eventType: "MESSAGE_RECEIVED", content: {} })
    });

    expect(response.statusCode).toBe(401);
  });

  it("runs follow-ups when X-Job-Key is valid", async () => {
    const run = vi.fn().mockResolvedValue({ processed: 1, created: 1, failed: 0, skipped: 0 });
    const response = await invokeRequest({
      method: "POST",
      url: "/internal/follow-ups/run",
      headers: {
        "x-job-key": "job-secret"
      },
      body: JSON.stringify({
        openingRangeStart: "2026-06-16",
        openingRangeEnd: "2026-06-18",
        limit: 100
      }),
      followUpRunner: {
        isRunning: () => false,
        run
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      processed: 1,
      created: 1,
      failed: 0,
      skipped: 0
    });
    expect(run).toHaveBeenCalledWith({
      openingRangeStart: "2026-06-16",
      openingRangeEnd: "2026-06-18",
      limit: 100
    });
  });

  it("rejects follow-up trigger without required body fields", async () => {
    const response = await invokeRequest({
      method: "POST",
      url: "/internal/follow-ups/run",
      headers: {
        "x-job-key": "job-secret"
      }
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects follow-up trigger without X-Job-Key", async () => {
    const response = await invokeRequest({
      method: "POST",
      url: "/internal/follow-ups/run"
    });

    expect(response.statusCode).toBe(401);
  });
});
