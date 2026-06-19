import { WtsCoreContactClient, WtsCrmClient } from "./crm.js";
import { PgBudgetRepository } from "./db.js";
import { runBudgetAutomation } from "./job.js";
import type { AutomationConfig, AutomationResult } from "./types.js";

export type FollowUpRunner = {
  run(): Promise<AutomationResult>;
  isRunning(): boolean;
};

export function createFollowUpRunner(config: AutomationConfig): FollowUpRunner {
  let running = false;

  return {
    isRunning() {
      return running;
    },
    async run() {
      if (running) {
        throw new FollowUpAlreadyRunningError();
      }

      running = true;
      const repository = new PgBudgetRepository(config);
      const crm = new WtsCrmClient(config.crmApiBaseUrl, config.crmBearerToken);
      const contacts = new WtsCoreContactClient(config.coreApiBaseUrl, config.crmBearerToken);

      try {
        return await runBudgetAutomation({ config, repository, crm, contacts });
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
