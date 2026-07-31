# Exclude Own-Company Follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Orçamentos com CNPJ da própria Ferraço não geram card no CRM; são marcados com `sent_dkw_at` e contabilizados como `skipped` (consomem o `limit` do lote).

**Architecture:** Helper puro `isOwnCompanyDocument` compara `cpf_cnpj` normalizado com uma constante de CNPJs. O loop em `runBudgetAutomation` checa isso após validar IDs e antes de contato/card: marca sent + `skipped`, ou `failed` se o mark falhar.

**Tech Stack:** TypeScript, Vitest, módulos existentes em `src/` / `test/`.

**Spec:** `docs/superpowers/specs/2026-07-31-exclude-own-company-followups-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| Create: `src/own-company.ts` | Lista de CNPJs + `isOwnCompanyDocument` |
| Create: `test/own-company.test.ts` | Testes unitários do helper |
| Modify: `src/job.ts` | Skip no loop (mark sent / skipped / failed) |
| Modify: `test/job.test.ts` | Testes de integração do skip Ferraço |

---

### Task 1: Helper `isOwnCompanyDocument`

**Files:**
- Create: `test/own-company.test.ts`
- Create: `src/own-company.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { isOwnCompanyDocument } from "../src/own-company.js";

describe("isOwnCompanyDocument", () => {
  it("returns true for known Ferraco CNPJs as digits", () => {
    expect(isOwnCompanyDocument("88287727000304")).toBe(true);
    expect(isOwnCompanyDocument("88287727000657")).toBe(true);
    expect(isOwnCompanyDocument("88287727000142")).toBe(true);
  });

  it("returns true when CNPJ has formatting masks", () => {
    expect(isOwnCompanyDocument("88.287.727/0003-04")).toBe(true);
  });

  it("returns true for numeric values", () => {
    expect(isOwnCompanyDocument(88287727000304)).toBe(true);
  });

  it("returns false for other documents, empty, or nullish", () => {
    expect(isOwnCompanyDocument("44431333053")).toBe(false);
    expect(isOwnCompanyDocument("")).toBe(false);
    expect(isOwnCompanyDocument(null)).toBe(false);
    expect(isOwnCompanyDocument(undefined)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- test/own-company.test.ts`

Expected: FAIL (module `../src/own-company.js` not found)

- [ ] **Step 3: Write minimal implementation**

```ts
const OWN_COMPANY_CNPJ_DIGITS = new Set([
  "88287727000304",
  "88287727000657",
  "88287727000142"
]);

export function isOwnCompanyDocument(value: unknown): boolean {
  const digits = normalizeDocumentDigits(value);
  return digits !== undefined && OWN_COMPANY_CNPJ_DIGITS.has(digits);
}

function normalizeDocumentDigits(value: unknown): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  const raw =
    typeof value === "string"
      ? value
      : typeof value === "number" && Number.isFinite(value)
        ? String(value)
        : typeof value === "bigint"
          ? String(value)
          : undefined;

  if (!raw) {
    return undefined;
  }

  const digits = raw.replace(/\D/g, "");
  return digits || undefined;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- test/own-company.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add test/own-company.test.ts src/own-company.ts
git commit -m "feat: add helper to detect Ferraco own-company CNPJs"
```

---

### Task 2: Skip Ferraço budgets in the automation job

**Files:**
- Modify: `test/job.test.ts`
- Modify: `src/job.ts`

- [ ] **Step 1: Write the failing job tests**

Inserir os dois `it(...)` **dentro** do `describe("budget automation job", ...)` em `test/job.test.ts`, imediatamente antes do `});` final do describe (reutilizar o `config` já existente):

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- test/job.test.ts`

Expected: FAIL — own-company budgets still create cards (`created: 1` em vez de `skipped: 1`)

- [ ] **Step 3: Implement skip in `src/job.ts`**

1. Import:

```ts
import { isOwnCompanyDocument } from "./own-company.js";
```

2. No loop, **depois** das validações de `davId`/`recordId` e **antes** do `try` de contato/card, inserir:

```ts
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
```

Não alterar a SQL nem o `LIMIT`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- test/job.test.ts`

Expected: PASS (todos os testes do arquivo)

- [ ] **Step 5: Run full suite + typecheck**

Run: `npm test && npm run typecheck`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/job.ts test/job.test.ts
git commit -m "feat: skip CRM cards for Ferraco own-company budgets"
```

---

## Done when

- [ ] Helper cobre dígitos, máscara, number e nullish
- [ ] Job marca `sent_dkw_at` sem `createCard`/`resolveContactId` para os 3 CNPJs
- [ ] Falha no mark do skip incrementa `failed`
- [ ] Cliente normal continua criando card
- [ ] `npm test` e `npm run typecheck` passam
