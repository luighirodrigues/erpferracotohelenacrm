import { loadConfig } from "./config.js";
import { createFollowUpRunner } from "./follow-up-runner.js";

const config = loadConfig();

if (!config.budgetOpeningRangeStart || !config.budgetOpeningRangeEnd) {
  throw new Error(
    "BUDGET_OPENING_RANGE_START and BUDGET_OPENING_RANGE_END are required for npm run run:once"
  );
}

const followUpRunner = createFollowUpRunner(config);

try {
  const result = await followUpRunner.run({
    openingRangeStart: config.budgetOpeningRangeStart,
    openingRangeEnd: config.budgetOpeningRangeEnd,
    limit: config.budgetLimit
  });
  console.log("Budget automation finished", result);
} catch (error) {
  console.error("Budget automation failed", error);
  process.exitCode = 1;
}
