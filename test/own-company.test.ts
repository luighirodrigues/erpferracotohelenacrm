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
