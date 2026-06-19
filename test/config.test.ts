import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("config", () => {
  it("uses a test-safe default budget limit of 10", () => {
    const config = loadConfig({
      DATABASE_URL: "postgres://example",
      INTERNAL_JOB_KEY: "job-secret",
      CRM_BEARER_TOKEN: "token",
      CRM_PANEL_TITLE: "Pipeline",
      CRM_STEP_TITLE: "Abertos 24h",
      BUDGET_OPENING_RANGE_START: "2026-06-01",
      BUDGET_OPENING_RANGE_END: "2026-06-30"
    });

    expect(config.budgetLimit).toBe(10);
    expect(config.budgetIdColumn).toBe("dav_id");
    expect(config.budgetOpeningRangeStart).toBe("2026-06-01");
    expect(config.budgetOpeningRangeEnd).toBe("2026-06-30");
    expect(config.budgetOpeningDateColumn).toBe("opening_date");
    expect(config.budgetOpeningTimeColumn).toBe("opening_time");
    expect(config.coreApiBaseUrl).toBe("https://api.wts.chat/core");
    expect(config.budgetContactPhoneColumns).toEqual(["cell_phone", "phone"]);
    expect(config.crmCustomFieldDate).toBe("data-da-dav");
  });
});
