import { loadConfig } from "./config.js";
import { WtsCoreContactClient, WtsCrmClient } from "./crm.js";
import { PgBudgetRepository } from "./db.js";
import { runBudgetAutomation } from "./job.js";

const config = loadConfig();
const repository = new PgBudgetRepository(config);
const crm = new WtsCrmClient(config.crmApiBaseUrl, config.crmBearerToken);
const contacts = new WtsCoreContactClient(config.coreApiBaseUrl, config.crmBearerToken);

try {
  const result = await runBudgetAutomation({ config, repository, crm, contacts });
  console.log("Budget automation finished", result);
} finally {
  await repository.close();
}
