import { describe, expect, it, vi } from "vitest";
import { runBudgetAutomation } from "../src/job.js";
import type { AutomationConfig, BudgetRepository, ContactClient, CrmClient } from "../src/types.js";

const config: AutomationConfig = {
  databaseUrl: "postgres://example",
  httpPort: 8080,
  flwWebhookSecret: "",
  internalJobKey: "job-secret",
  crmApiBaseUrl: "https://api.wts.chat/crm",
  coreApiBaseUrl: "https://api.wts.chat/core",
  crmBearerToken: "token",
  crmPanelTitle: "Pipeline",
  crmStepTitle: "Abertos 24h",
  timezone: "America/Sao_Paulo",
  budgetSchema: "raw",
  budgetTable: "ferraco_budgets",
  budgetIdColumn: "dav_id",
  budgetStatusColumn: "status",
  budgetOpeningDateColumn: "opening_date",
  budgetOpeningTimeColumn: "opening_time",
  budgetSentAtColumn: "sent_dkw_at",
  budgetOpenStatus: "OPEN",
  budgetOpeningRangeStart: "2026-06-01",
  budgetOpeningRangeEnd: "2026-06-30",
  budgetContactPhoneColumns: ["cell_phone", "phone"],
  budgetLimit: 100,
  crmCustomFieldDav: "dav",
  crmCustomFieldDate: "data_da_dav",
  crmCustomFieldTime: "hora_da_dav",
  crmCustomFieldPhone: "telefone",
  crmCustomFieldBuyer: "nome_do_comprador",
  crmCustomFieldSeller: "vendedor"
};

describe("budget automation job", () => {
  it("creates CRM cards and then marks each budget as sent", async () => {
    const calls: string[] = [];
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        {
          dav_id: "2470861",
          customer_name: "Cliente",
          cell_phone: "48999999999",
          phone: "4833333333",
          total: 10,
          created_at: new Date("2026-06-08T10:00:00.000Z")
        }
      ]),
      markBudgetAsSent: vi.fn(async () => {
        calls.push("mark");
      }),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => {
        calls.push("create");
        return { id: "card-123" };
      })
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => {
        calls.push("contact");
        return "contact-cell";
      })
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 1, failed: 0, skipped: 0 });
    expect(calls).toEqual(["contact", "create", "mark"]);
    expect(contacts.resolveContactId).toHaveBeenCalledWith({
      name: "Cliente",
      phoneNumber: "48999999999"
    });
    expect(crm.createCard).toHaveBeenCalledWith(
      expect.objectContaining({
        contactIds: ["contact-cell"]
      })
    );
    expect(repository.markBudgetAsSent).toHaveBeenCalledWith("2470861", new Date("2026-06-09T14:00:00.000Z"));
  });

  it("tries the secondary phone when the cell phone is invalid", async () => {
    const phones: string[] = [];
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        { dav_id: "2470861", customer_name: "Cliente", cell_phone: "999822245", phone: "5332736260", total: 10 }
      ]),
      markBudgetAsSent: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => ({ id: "card-123" }))
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async ({ phoneNumber }) => {
        phones.push(phoneNumber);
        return "contact-phone";
      })
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 1, failed: 0, skipped: 0 });
    expect(phones).toEqual(["5332736260"]);
    expect(crm.createCard).toHaveBeenCalledWith(
      expect.objectContaining({
        contactIds: ["contact-phone"]
      })
    );
  });

  it("creates the card without contact when no phone number is valid", async () => {
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        { dav_id: "2470861", customer_name: "Cliente", cell_phone: null, phone: "0", total: 10 }
      ]),
      markBudgetAsSent: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => ({ id: "card-123" }))
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => "contact-cell")
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 1, failed: 0, skipped: 0 });
    expect(contacts.resolveContactId).not.toHaveBeenCalled();
    expect(crm.createCard).toHaveBeenCalledWith(
      expect.objectContaining({
        contactIds: undefined
      })
    );
    expect(repository.markBudgetAsSent).toHaveBeenCalledWith("2470861", new Date("2026-06-09T14:00:00.000Z"));
  });

  it("creates the card without contact when contact resolution fails", async () => {
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        { dav_id: "2470861", customer_name: "Cliente", cell_phone: "48999999999", total: 10 }
      ]),
      markBudgetAsSent: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => ({ id: "card-123" }))
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => undefined)
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 1, failed: 0, skipped: 0 });
    expect(crm.createCard).toHaveBeenCalledWith(
      expect.objectContaining({
        contactIds: undefined
      })
    );
  });

  it("does not mark a budget as sent when card creation fails", async () => {
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        { dav_id: "2470861", customer_name: "Cliente", cell_phone: "48999999999", total: 10, created_at: new Date("2026-06-08T10:00:00.000Z") }
      ]),
      markBudgetAsSent: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => {
        throw new Error("CRM unavailable");
      })
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => "contact-cell")
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 0, failed: 1, skipped: 0 });
    expect(repository.markBudgetAsSent).not.toHaveBeenCalled();
  });

  it("marks Ferraco own-company budgets as sent without creating CRM cards", async () => {
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        {
          dav_id: "2470999",
          customer_name: "Ferraco Sul",
          cpf_cnpj: "88287727000304",
          cell_phone: "48999999999",
          total: 10
        }
      ]),
      markBudgetAsSent: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => ({ id: "card-123" }))
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => "contact-cell")
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 0, failed: 0, skipped: 1 });
    expect(crm.createCard).not.toHaveBeenCalled();
    expect(contacts.resolveContactId).not.toHaveBeenCalled();
    expect(repository.markBudgetAsSent).toHaveBeenCalledWith(
      "2470999",
      new Date("2026-06-09T14:00:00.000Z")
    );
  });

  it("counts as failed when marking an own-company budget as sent fails", async () => {
    const repository: BudgetRepository = {
      fetchEligibleBudgets: vi.fn(async () => [
        {
          dav_id: "2470999",
          customer_name: "Ferraco Sul",
          cpf_cnpj: "88.287.727/0006-57",
          cell_phone: "48999999999",
          total: 10
        }
      ]),
      markBudgetAsSent: vi.fn(async () => {
        throw new Error("db down");
      }),
      close: vi.fn(async () => undefined)
    };
    const crm: CrmClient = {
      resolvePanelContext: vi.fn(async () => ({
        panelId: "panel-123",
        stepId: "step-123",
        customFields: []
      })),
      createCard: vi.fn(async () => ({ id: "card-123" }))
    };
    const contacts: ContactClient = {
      resolveContactId: vi.fn(async () => "contact-cell")
    };

    const result = await runBudgetAutomation({
      config,
      repository,
      crm,
      contacts,
      now: new Date("2026-06-09T14:00:00.000Z")
    });

    expect(result).toEqual({ processed: 1, created: 0, failed: 1, skipped: 0 });
    expect(crm.createCard).not.toHaveBeenCalled();
    expect(contacts.resolveContactId).not.toHaveBeenCalled();
  });
});
