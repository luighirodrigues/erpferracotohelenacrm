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
