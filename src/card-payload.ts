import { buildCustomFieldsForPanel, type PanelCustomFieldDefinition } from "./custom-fields.js";
import { formatSoldProductsForDescription } from "./products.js";
import type { BudgetRecord, CreateCardPayload } from "./types.js";

const TITLE_MAX_LENGTH = 500;
const DESCRIPTION_MAX_LENGTH = 8000;

type BuildCardPayloadArgs = {
  stepId: string;
  budget: BudgetRecord;
  davId?: string;
  contactIds?: string[];
  panelCustomFields?: PanelCustomFieldDefinition[];
};

export function resolveDavId(budget: BudgetRecord, davId?: string): string | undefined {
  return davId ?? scalarValue(budget.dav_id);
}

export function buildCardTitle(davId: string, customerName?: string): string {
  const title = customerName ? `Orcamento - ${davId} - ${customerName}` : `Orcamento - ${davId}`;
  return truncate(title, TITLE_MAX_LENGTH) || "Orcamento aberto ha mais de 24h";
}

export function buildCardPayload(args: BuildCardPayloadArgs): CreateCardPayload {
  const davId = resolveDavId(args.budget, args.davId);

  if (!davId) {
    throw new Error("Budget is missing dav_id");
  }

  const customerName = scalarValue(firstDefined(args.budget, ["customer_name", "client_name", "name", "customer", "razao_social"]));
  const monetaryAmount = numberValue(firstDefined(args.budget, ["value", "total", "amount", "valor_total", "budget_total"]));
  const panelCustomFields = args.panelCustomFields ?? [];
  const customFields =
    panelCustomFields.length > 0 ? buildCustomFieldsForPanel(args.budget, panelCustomFields) : undefined;
  const hasCustomFields = Boolean(customFields && Object.keys(customFields).length > 0);
  const description = buildCardDescription(args.budget, davId, hasCustomFields);

  return {
    stepId: args.stepId,
    title: buildCardTitle(davId, customerName),
    description,
    monetaryAmount,
    contactIds: args.contactIds?.length ? args.contactIds : undefined,
    customFields,
    metadata: {
      source: "raw.ferraco_budgets",
      automation: "open-budget-24h",
      budgetId: davId,
      openedAt: formatOpeningDateTime(args.budget.opening_date, args.budget.opening_time)
    }
  };
}

export function buildCardDescription(budget: BudgetRecord, davId: string, productsOnly = false): string | undefined {
  const productsBlock = formatSoldProductsForDescription(budget.list_of_sold_products);

  if (productsOnly) {
    return productsBlock ? truncate(productsBlock, DESCRIPTION_MAX_LENGTH) : undefined;
  }

  return buildDescription(budget, davId, productsBlock);
}

export function buildDescription(
  budget: BudgetRecord,
  davId: string,
  productsBlock?: string
): string | undefined {
  const lines = [
    ["Dav", davId],
    ["Data da Dav", formatDescriptionDate(budget.opening_date)],
    ["Hora", formatDescriptionTime(budget.opening_time)],
    ["Telefone", scalarValue(budget.cell_phone) ?? scalarValue(budget.phone)],
    ["Nome do Comprador", scalarValue(budget.customer_name)],
    ["Vendedor", scalarValue(firstDefined(budget, ["seller_name", "seller_id"]))]
  ]
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([label, value]) => `${label}: ${String(value)}`);

  if (productsBlock) {
    lines.push("", productsBlock);
  }

  if (lines.length === 0) {
    return undefined;
  }

  return truncate(lines.join("\n"), DESCRIPTION_MAX_LENGTH);
}

export { buildCustomFieldsForPanel };

function firstDefined(record: BudgetRecord, fieldNames: string[]): unknown {
  return fieldNames.map((name) => record[name]).find((value) => value !== undefined && value !== null && value !== "");
}

function scalarValue(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === "bigint") {
    return String(value);
  }

  return undefined;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.includes(",") ? value.replace(/\./g, "").replace(",", ".") : value;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function formatDescriptionDate(value: unknown): string | undefined {
  if (value instanceof Date) {
    return `${pad2(value.getUTCDate())}/${pad2(value.getUTCMonth() + 1)}/${value.getUTCFullYear()}`;
  }

  if (typeof value === "string" && value.trim()) {
    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
  }

  return scalarValue(value);
}

function formatDescriptionTime(value: unknown): string | undefined {
  if (value instanceof Date) {
    return `${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
  }

  if (typeof value === "string" && value.trim()) {
    const timeMatch = value.match(/^(\d{2}):(\d{2})/);
    if (timeMatch) {
      return `${timeMatch[1]}:${timeMatch[2]}`;
    }
  }

  return scalarValue(value);
}

function formatOpeningDateTime(dateValue: unknown, timeValue: unknown): string | undefined {
  const date = formatDescriptionDate(dateValue);
  const time = formatDescriptionTime(timeValue);

  if (!date && !time) {
    return undefined;
  }

  return [date, time].filter(Boolean).join(" ");
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}
