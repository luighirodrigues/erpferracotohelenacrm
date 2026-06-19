import { describe, expect, it } from "vitest";
import { getValidPhoneCandidates, isValidBrazilPhone, normalizePhoneDigits } from "../src/phone.js";

describe("phone validation", () => {
  it("rejects empty, zero and incomplete numbers", () => {
    expect(isValidBrazilPhone("")).toBe(false);
    expect(isValidBrazilPhone("0")).toBe(false);
    expect(isValidBrazilPhone("999822245")).toBe(false);
  });

  it("accepts valid brazilian mobile and landline numbers", () => {
    expect(isValidBrazilPhone("53981350670")).toBe(true);
    expect(isValidBrazilPhone("5332737488")).toBe(true);
    expect(isValidBrazilPhone("(53) 98135-0670")).toBe(true);
  });

  it("returns only valid normalized candidates in priority order", () => {
    const phones = getValidPhoneCandidates(["cell_phone", "phone"], {
      cell_phone: "999822245",
      phone: "5332736260"
    });

    expect(phones).toEqual(["5332736260"]);
    expect(normalizePhoneDigits(phones[0]!)).toBe("5332736260");
  });
});
