import { parseIsoDate } from "./date-window.js";
import type { FollowUpRunOptions } from "./types.js";

export class FollowUpRequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FollowUpRequestValidationError";
  }
}

export function parseFollowUpRunRequest(body: Record<string, unknown>): FollowUpRunOptions {
  const openingRangeStart = readIsoDate(body, [
    "openingRangeStart",
    "budgetOpeningRangeStart",
    "BUDGET_OPENING_RANGE_START"
  ]);
  const openingRangeEnd = readIsoDate(body, ["openingRangeEnd", "budgetOpeningRangeEnd", "BUDGET_OPENING_RANGE_END"]);
  const limit = readLimit(body);

  if (!openingRangeStart) {
    throw new FollowUpRequestValidationError(
      "Missing openingRangeStart (YYYY-MM-DD). Accepted keys: openingRangeStart, budgetOpeningRangeStart, BUDGET_OPENING_RANGE_START"
    );
  }

  if (!openingRangeEnd) {
    throw new FollowUpRequestValidationError(
      "Missing openingRangeEnd (YYYY-MM-DD). Accepted keys: openingRangeEnd, budgetOpeningRangeEnd, BUDGET_OPENING_RANGE_END"
    );
  }

  if (limit == null) {
    throw new FollowUpRequestValidationError(
      "Missing limit. Accepted keys: limit, budgetLimit, BUDGET_LIMIT"
    );
  }

  return {
    openingRangeStart,
    openingRangeEnd,
    limit
  };
}

function readIsoDate(body: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = body[key];

    if (typeof value !== "string" || !value.trim()) {
      continue;
    }

    const normalized = value.trim();
    const { year, month, day } = parseIsoDate(normalized, key);

    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return undefined;
}

function readLimit(body: Record<string, unknown>): number | undefined {
  for (const key of ["limit", "budgetLimit", "BUDGET_LIMIT"]) {
    const value = body[key];

    if (value === undefined || value === null || value === "") {
      continue;
    }

    const parsed = typeof value === "number" ? value : Number(value);

    if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isInteger(parsed)) {
      throw new FollowUpRequestValidationError(`${key} must be a positive integer`);
    }

    return parsed;
  }

  return undefined;
}
