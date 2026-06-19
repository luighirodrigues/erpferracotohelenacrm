import { WtsCoreContactClient, WtsCrmClient } from "./crm.js";
import { PgBudgetRepository } from "./db.js";
import { runBudgetAutomation } from "./job.js";
import type { AutomationConfig, AutomationResult, FollowUpRunOptions } from "./types.js";

export type FollowUpRunner = {
  run(options: FollowUpRunOptions): Promise<AutomationResult>;
  isRunning(): boolean;
};

export function createFollowUpRunner(config: AutomationConfig): FollowUpRunner {
  let running = false;

  return {
    isRunning() {
      return running;
    },
    async run(options: FollowUpRunOptions) {
      if (running) {
        throw new FollowUpAlreadyRunningError();
      }

      running = true;
      const runConfig: AutomationConfig = {
        ...config,
        budgetOpeningRangeStart: options.openingRangeStart,
        budgetOpeningRangeEnd: options.openingRangeEnd,
        budgetLimit: options.limit
      };
      const repository = new PgBudgetRepository(runConfig);
      const crm = new WtsCrmClient(runConfig.crmApiBaseUrl, runConfig.crmBearerToken);
      const contacts = new WtsCoreContactClient(runConfig.coreApiBaseUrl, runConfig.crmBearerToken);

      try {
        return await runBudgetAutomation({ config: runConfig, repository, crm, contacts });
      } finally {
        await repository.close();
        running = false;
      }
    }
  };
}

export class FollowUpAlreadyRunningError extends Error {
  constructor() {
    super("Follow-up automation is already running");
    this.name = "FollowUpAlreadyRunningError";
  }
}
