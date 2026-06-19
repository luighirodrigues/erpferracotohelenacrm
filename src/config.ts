import "dotenv/config";
import { parseIsoDate } from "./date-window.js";
import type { AutomationConfig } from "./types.js";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AutomationConfig {
  const budgetOpeningRangeStart = requiredIsoDate(env.BUDGET_OPENING_RANGE_START, "BUDGET_OPENING_RANGE_START");
  const budgetOpeningRangeEnd = requiredIsoDate(env.BUDGET_OPENING_RANGE_END, "BUDGET_OPENING_RANGE_END");

  return {
    databaseUrl: required(env.DATABASE_URL, "DATABASE_URL"),
    httpPort: Number(env.HTTP_PORT ?? "8080"),
    flwWebhookSecret: env.FLW_WEBHOOK_SECRET?.trim() ?? "",
    internalJobKey: required(env.INTERNAL_JOB_KEY, "INTERNAL_JOB_KEY"),
    crmApiBaseUrl: env.CRM_API_BASE_URL ?? "https://api.wts.chat/crm",
    coreApiBaseUrl: env.CORE_API_BASE_URL ?? "https://api.wts.chat/core",
    crmBearerToken: required(env.CRM_BEARER_TOKEN, "CRM_BEARER_TOKEN"),
    crmPanelTitle: required(env.CRM_PANEL_TITLE, "CRM_PANEL_TITLE"),
    crmStepTitle: required(env.CRM_STEP_TITLE, "CRM_STEP_TITLE"),
    timezone: env.TIMEZONE ?? "America/Sao_Paulo",
    budgetSchema: env.BUDGET_SCHEMA ?? "raw",
    budgetTable: env.BUDGET_TABLE ?? "ferraco_budgets",
    budgetIdColumn: env.BUDGET_ID_COLUMN ?? "dav_id",
    budgetStatusColumn: env.BUDGET_STATUS_COLUMN ?? "status",
    budgetOpeningDateColumn: env.BUDGET_OPENING_DATE_COLUMN ?? "opening_date",
    budgetOpeningTimeColumn: env.BUDGET_OPENING_TIME_COLUMN ?? "opening_time",
    budgetSentAtColumn: env.BUDGET_SENT_AT_COLUMN ?? "sent_dkw_at",
    budgetOpenStatus: env.BUDGET_OPEN_STATUS ?? "OPEN",
    budgetOpeningRangeStart,
    budgetOpeningRangeEnd,
    budgetContactPhoneColumns: splitList(env.BUDGET_CONTACT_PHONE_COLUMNS ?? "cell_phone,phone"),
    budgetLimit: Number(env.BUDGET_LIMIT ?? "10"),
    crmCustomFieldDav: env.CRM_CUSTOM_FIELD_DAV ?? "dav",
    crmCustomFieldDate: env.CRM_CUSTOM_FIELD_DATE ?? "data-da-dav",
    crmCustomFieldTime: env.CRM_CUSTOM_FIELD_TIME ?? "hora",
    crmCustomFieldPhone: env.CRM_CUSTOM_FIELD_PHONE ?? "telefone",
    crmCustomFieldBuyer: env.CRM_CUSTOM_FIELD_BUYER ?? "nome-do-comprador",
    crmCustomFieldSeller: env.CRM_CUSTOM_FIELD_SELLER ?? "vendedor"
  };
}

function required(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function requiredIsoDate(value: string | undefined, name: string): string {
  const normalized = required(value, name).trim();
  const { year, month, day } = parseIsoDate(normalized, name);

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
