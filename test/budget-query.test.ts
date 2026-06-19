import { describe, expect, it } from "vitest";
import { buildFetchBudgetsQuery, buildMarkSentQuery } from "../src/budget-query.js";

describe("budget query", () => {
  it("selects only open budgets in the configured date range, older than 24h and not sent yet", () => {
    const query = buildFetchBudgetsQuery({
      schema: "raw",
      table: "ferraco_budgets",
      idColumn: "id",
      statusColumn: "status",
      openingDateColumn: "opening_date",
      openingTimeColumn: "opening_time",
      sentAtColumn: "sent_dkw_at",
      openStatus: "OPEN",
      olderThan: new Date("2026-06-08T14:00:00.000Z"),
      rangeStart: new Date("2026-06-01T03:00:00.000Z"),
      rangeEnd: new Date("2026-07-01T03:00:00.000Z"),
      limit: 100
    });

    expect(query.text).toContain('FROM "raw"."ferraco_budgets" AS budget');
    expect(query.text).toContain('budget."sent_dkw_at" IS NULL');
    expect(query.text).toContain('budget."status" = $1');
    expect(query.text).toContain('(budget."opening_date"::date + budget."opening_time"::time) AS budget_opened_at');
    expect(query.text).not.toContain("AT TIME ZONE");
    expect(query.text).toContain('budget_opened_at < $2');
    expect(query.text).toContain('budget_opened_at >= $3');
    expect(query.text).toContain('budget_opened_at < $4');
    expect(query.text).toContain("LIMIT $5");
    expect(query.values).toEqual([
      "OPEN",
      new Date("2026-06-08T14:00:00.000Z"),
      new Date("2026-06-01T03:00:00.000Z"),
      new Date("2026-07-01T03:00:00.000Z"),
      100
    ]);
  });

  it("marks a budget as sent only if it has not been sent already", () => {
    const query = buildMarkSentQuery({
      schema: "raw",
      table: "ferraco_budgets",
      idColumn: "id",
      sentAtColumn: "sent_dkw_at",
      budgetId: "budget-123",
      sentAt: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(query.text).toContain('UPDATE "raw"."ferraco_budgets"');
    expect(query.text).toContain('SET "sent_dkw_at" = $1');
    expect(query.text).toContain('WHERE "id" = $2');
    expect(query.text).toContain('"sent_dkw_at" IS NULL');
    expect(query.values).toEqual([new Date("2026-06-09T14:00:00.000Z"), "budget-123"]);
  });
});
