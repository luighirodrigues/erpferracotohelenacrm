import { describe, expect, it } from "vitest";
import { FollowUpRequestValidationError, parseFollowUpRunRequest } from "../src/follow-up-request.js";

describe("parseFollowUpRunRequest", () => {
  it("parses camelCase request fields", () => {
    expect(
      parseFollowUpRunRequest({
        openingRangeStart: "2026-06-16",
        openingRangeEnd: "2026-06-18",
        limit: 100
      })
    ).toEqual({
      openingRangeStart: "2026-06-16",
      openingRangeEnd: "2026-06-18",
      limit: 100
    });
  });

  it("accepts env-style keys", () => {
    expect(
      parseFollowUpRunRequest({
        BUDGET_OPENING_RANGE_START: "2026-06-01",
        BUDGET_OPENING_RANGE_END: "2026-06-30",
        BUDGET_LIMIT: "25"
      })
    ).toEqual({
      openingRangeStart: "2026-06-01",
      openingRangeEnd: "2026-06-30",
      limit: 25
    });
  });

  it("requires openingRangeStart", () => {
    expect(() =>
      parseFollowUpRunRequest({
        openingRangeEnd: "2026-06-18",
        limit: 10
      })
    ).toThrow(FollowUpRequestValidationError);
  });
});
