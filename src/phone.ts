import type { BudgetRecord } from "./types.js";

export function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidBrazilPhone(value: string): boolean {
  const digits = normalizePhoneDigits(value);

  if (!digits || /^0+$/.test(digits)) {
    return false;
  }

  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;

  if (local.length !== 10 && local.length !== 11) {
    return false;
  }

  const areaCode = Number(local.slice(0, 2));
  if (areaCode < 11 || areaCode > 99) {
    return false;
  }

  if (local.length === 11 && local[2] !== "9") {
    return false;
  }

  return true;
}

export function normalizePhoneForApi(value: string): string | undefined {
  if (!isValidBrazilPhone(value)) {
    return undefined;
  }

  const digits = normalizePhoneDigits(value);

  if (digits.length === 10 || digits.length === 11) {
    return digits;
  }

  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }

  return undefined;
}

export function getValidPhoneCandidates(columns: string[], budget: BudgetRecord): string[] {
  const seen = new Set<string>();
  const phones: string[] = [];

  for (const column of columns) {
    const raw = budget[column];

    if (typeof raw !== "string" || !raw.trim()) {
      continue;
    }

    const normalized = normalizePhoneForApi(raw);

    if (!normalized || seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    phones.push(normalized);
  }

  return phones;
}
