import { describe, expect, it } from "vitest";
import { getCurrentMonthWindow, getOpeningDateRange, getOlderThanCutoff } from "../src/date-window.js";

describe("date window", () => {
  it("builds an inclusive opening date range in the configured timezone", () => {
    const range = getOpeningDateRange("2026-06-01", "2026-06-30", "America/Sao_Paulo");

    expect(range.start.toISOString()).toBe("2026-06-01T03:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-07-01T03:00:00.000Z");
  });

  it("supports a single-day opening date range", () => {
    const range = getOpeningDateRange("2026-06-08", "2026-06-08", "America/Sao_Paulo");

    expect(range.start.toISOString()).toBe("2026-06-08T03:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-06-09T03:00:00.000Z");
  });

  it("uses the current month in the configured timezone", () => {
    const now = new Date("2026-06-09T14:00:00.000Z");

    const window = getCurrentMonthWindow(now, "America/Sao_Paulo");

    expect(window.start.toISOString()).toBe("2026-06-01T03:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-07-01T03:00:00.000Z");
  });

  it("calculates the older-than-24-hours cutoff from the execution time", () => {
    const now = new Date("2026-06-09T14:00:00.000Z");

    const cutoff = getOlderThanCutoff(now);

    expect(cutoff.toISOString()).toBe("2026-06-08T14:00:00.000Z");
  });
});
