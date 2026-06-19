import type { BudgetRecord } from "./types.js";

export type PanelCustomFieldDefinition = {
  key: string;
  type: string;
  name?: string;
};

type SemanticField = "dav" | "date" | "time" | "phone" | "buyer" | "seller";

const SEMANTIC_FIELD_MATCHERS: Record<SemanticField, { label: string; names: string[]; keys: string[] }> = {
  dav: {
    label: "Dav",
    names: ["dav"],
    keys: ["dav"]
  },
  date: {
    label: "Data da Dav",
    names: ["data da dav"],
    keys: ["data-da-dav", "data_da_dav"]
  },
  time: {
    label: "Hora",
    names: ["hora", "hora da dav"],
    keys: ["hora", "hora-da-dav", "hora_da_dav"]
  },
  phone: {
    label: "Telefone",
    names: ["telefone"],
    keys: ["telefone"]
  },
  buyer: {
    label: "Nome do Comprador",
    names: ["nome do comprador"],
    keys: ["nome-do-comprador", "nome_do_comprador"]
  },
  seller: {
    label: "Vendedor",
    names: ["vendedor"],
    keys: ["vendedor"]
  }
};

const REQUIRED_SEMANTIC_FIELDS: SemanticField[] = ["dav", "date", "phone", "buyer", "seller"];

export function flattenPanelCustomFields(fields: PanelCustomFieldDefinition[]): PanelCustomFieldDefinition[] {
  const flattened: PanelCustomFieldDefinition[] = [];

  for (const field of fields) {
    if (field.type === "GROUP") {
      continue;
    }

    if (field.key) {
      flattened.push(field);
    }
  }

  return flattened;
}

export function buildCustomFieldsForPanel(
  budget: BudgetRecord,
  definitions: PanelCustomFieldDefinition[]
): Record<string, unknown> {
  const customFields: Record<string, unknown> = {};

  for (const definition of definitions) {
    const semantic = matchSemanticField(definition);

    if (!semantic) {
      continue;
    }

    const rawValue = resolveSemanticValue(budget, semantic);
    const formatted = formatCustomFieldValue(rawValue, definition.type);

    if (formatted !== undefined && formatted !== null && formatted !== "") {
      customFields[definition.key] = formatted;
    }
  }

  return customFields;
}

export function listMissingSemanticFields(definitions: PanelCustomFieldDefinition[]): string[] {
  const mapped = new Set(
    definitions
      .map((definition) => matchSemanticField(definition))
      .filter((semantic): semantic is SemanticField => semantic !== undefined)
  );

  return REQUIRED_SEMANTIC_FIELDS.filter((semantic) => !mapped.has(semantic)).map(
    (semantic) => SEMANTIC_FIELD_MATCHERS[semantic].label
  );
}

export function matchSemanticField(definition: PanelCustomFieldDefinition): SemanticField | undefined {
  const normalizedName = definition.name ? normalizeFieldToken(definition.name) : "";
  const normalizedKey = normalizeFieldToken(definition.key);

  for (const [semantic, matcher] of Object.entries(SEMANTIC_FIELD_MATCHERS) as Array<
    [SemanticField, (typeof SEMANTIC_FIELD_MATCHERS)[SemanticField]]
  >) {
    if (matcher.names.some((name) => normalizeFieldToken(name) === normalizedName)) {
      return semantic;
    }

    if (matcher.keys.some((key) => normalizeFieldToken(key) === normalizedKey)) {
      return semantic;
    }
  }

  return undefined;
}

export function normalizeFieldToken(value: string): string {
  return value.trim().toLocaleLowerCase("pt-BR").replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function resolveSemanticValue(budget: BudgetRecord, semantic: SemanticField): unknown {
  switch (semantic) {
    case "dav":
      return budget.dav_id;
    case "date":
      return budget.opening_date;
    case "time":
      return budget.opening_time;
    case "phone":
      return scalarValue(budget.cell_phone) ?? scalarValue(budget.phone);
    case "buyer":
      return scalarValue(budget.customer_name);
    case "seller":
      return scalarValue(firstDefined(budget, ["seller_name", "seller_id"]));
  }
}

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

function formatCustomFieldValue(value: unknown, type: string): unknown {
  switch (type) {
    case "INTEGER": {
      const parsed = parseInteger(value);
      return parsed === undefined ? undefined : parsed;
    }
    case "FLOAT": {
      const parsed = parseFloatValue(value);
      return parsed === undefined ? undefined : parsed;
    }
    case "BOOLEAN":
      return Boolean(value);
    case "DATE":
      return toCustomFieldDate(value);
    case "TIME":
      return formatOpeningTime(value, false);
    case "DATETIME":
      return toCustomFieldDateTime(value);
    case "STRING":
    case "TEXT":
    case "SINGLESELECT":
    case "MULTISELECT":
    default:
      return scalarValue(value);
  }
}

function parseInteger(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function parseFloatValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function toCustomFieldDate(value: unknown): string | undefined {
  if (value instanceof Date) {
    return `${value.getUTCFullYear()}-${pad2(value.getUTCMonth() + 1)}-${pad2(value.getUTCDate())}T00:00:00.000Z`;
  }

  if (typeof value === "string" && value.trim()) {
    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00.000Z`;
    }
  }

  return undefined;
}

function toCustomFieldDateTime(value: unknown): string | undefined {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
  }

  return undefined;
}

function formatOpeningTime(value: unknown, includeSeconds = false): string | undefined {
  if (value instanceof Date) {
    return includeSeconds
      ? `${pad2(value.getHours())}:${pad2(value.getMinutes())}:${pad2(value.getSeconds())}`
      : `${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
  }

  if (typeof value === "string" && value.trim()) {
    const timeMatch = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (timeMatch) {
      const hours = pad2(Number(timeMatch[1]));
      const minutes = pad2(Number(timeMatch[2]));
      const seconds = pad2(Number(timeMatch[3] ?? "0"));

      return includeSeconds ? `${hours}:${minutes}:${seconds}` : `${hours}:${minutes}`;
    }
  }

  return undefined;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}
