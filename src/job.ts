import { buildCardPayload, resolveDavId } from "./card-payload.js";
import { listMissingSemanticFields } from "./custom-fields.js";
import { getOpeningDateRange, getOlderThanCutoff } from "./date-window.js";
import { isOwnCompanyDocument } from "./own-company.js";
import { getValidPhoneCandidates } from "./phone.js";
import type { AutomationConfig, AutomationResult, BudgetRecord, BudgetRepository, ContactClient, CrmClient } from "./types.js";

type RunBudgetAutomationArgs = {
  config: AutomationConfig;
  repository: BudgetRepository;
  crm: CrmClient;
  contacts?: ContactClient;
  now?: Date;
};

export async function runBudgetAutomation(args: RunBudgetAutomationArgs): Promise<AutomationResult> {
  const { budgetOpeningRangeStart, budgetOpeningRangeEnd } = args.config;

  if (!budgetOpeningRangeStart || !budgetOpeningRangeEnd) {
    throw new Error("budgetOpeningRangeStart and budgetOpeningRangeEnd are required");
  }

  const now = args.now ?? new Date();
  const openingRange = getOpeningDateRange(budgetOpeningRangeStart, budgetOpeningRangeEnd, args.config.timezone);
  const olderThan = getOlderThanCutoff(now);
  const budgets = await args.repository.fetchEligibleBudgets({
    olderThan,
    rangeStart: openingRange.start,
    rangeEnd: openingRange.end
  });

  if (budgets.length === 0) {
    return { processed: 0, created: 0, failed: 0, skipped: 0 };
  }

  const panelContext = await args.crm.resolvePanelContext(args.config.crmPanelTitle, args.config.crmStepTitle);

  if (panelContext.customFields.length === 0) {
    console.warn(
      `CRM panel "${args.config.crmPanelTitle}" has no custom fields configured. Cards will use description as fallback until fields are created in the CRM.`
    );
  } else {
    const missingFields = listMissingSemanticFields(panelContext.customFields);

    if (missingFields.length > 0) {
      console.warn(
        `CRM panel "${args.config.crmPanelTitle}" is missing custom fields: ${missingFields.join(", ")}. Available fields: ${panelContext.customFields.map((field) => field.name ?? field.key).join(", ")}`
      );
    }
  }

  let created = 0;
  let failed = 0;
  let skipped = 0;

  for (const budget of budgets) {
    const davId = resolveDavId(budget);
    const recordId = budget[args.config.budgetIdColumn];

    if (!davId) {
      failed += 1;
      console.error("Budget skipped because dav_id is empty");
      continue;
    }

    if (recordId === undefined || recordId === null || recordId === "") {
      failed += 1;
      console.error(`Budget ${davId} skipped because ${args.config.budgetIdColumn} is empty`);
      continue;
    }

    if (isOwnCompanyDocument(budget.cpf_cnpj)) {
      try {
        await args.repository.markBudgetAsSent(String(recordId), now);
        skipped += 1;
        console.warn(`Budget ${davId}: own-company CNPJ, marked as sent without CRM card`);
      } catch (error) {
        failed += 1;
        console.error(`Failed to mark own-company budget ${davId} as sent`, error);
      }
      continue;
    }

    try {
      let contactIds: string[] | undefined;

      if (args.contacts) {
        const validPhones = getValidPhoneCandidates(args.config.budgetContactPhoneColumns, budget);

        if (validPhones.length === 0) {
          console.warn(`Budget ${davId}: no valid phone number, creating card without contact`);
        } else {
          contactIds = await resolveBudgetContactIds(args.contacts, budget, validPhones);

          if (!contactIds) {
            console.warn(`Budget ${davId}: contact could not be resolved, creating card without contact`);
          }
        }
      }

      await args.crm.createCard(
        buildCardPayload({
          stepId: panelContext.stepId,
          budget,
          davId,
          contactIds,
          panelCustomFields: panelContext.customFields
        })
      );

      await args.repository.markBudgetAsSent(String(recordId), now);
      created += 1;
    } catch (error) {
      failed += 1;
      console.error(`Failed to send budget ${davId} to CRM`, error);
    }
  }

  return {
    processed: budgets.length,
    created,
    failed,
    skipped
  };
}

async function resolveBudgetContactIds(
  contacts: ContactClient,
  budget: BudgetRecord,
  validPhones: string[]
): Promise<string[] | undefined> {
  const name = stringValue(budget.customer_name);

  for (const phoneNumber of validPhones) {
    try {
      const contactId = await contacts.resolveContactId({ name, phoneNumber });

      if (contactId) {
        return [contactId];
      }
    } catch (error) {
      console.error(`Failed to resolve contact for phone ${phoneNumber}`, error);
    }
  }

  return undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
