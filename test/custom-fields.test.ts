import { describe, expect, it } from "vitest";
import {
  buildCustomFieldsForPanel,
  listMissingSemanticFields,
  matchSemanticField,
  normalizeFieldToken
} from "../src/custom-fields.js";

describe("custom fields", () => {
  it("maps budget values to the real panel keys returned by the CRM API", () => {
    const customFields = buildCustomFieldsForPanel(
      {
        dav_id: 2473289,
        opening_date: "2026-06-08",
        opening_time: "14:30:00",
        cell_phone: "48999999999",
        customer_name: "Cliente",
        seller_name: "Vendedor"
      },
      [
        { key: "dav", type: "INTEGER", name: "Dav" },
        { key: "data-da-dav", type: "DATE", name: "Data da Dav" },
        { key: "hora", type: "TIME", name: "Hora" },
        { key: "telefone", type: "STRING", name: "Telefone" },
        { key: "nome-do-comprador", type: "STRING", name: "Nome do Comprador" },
        { key: "vendedor", type: "STRING", name: "Vendedor" }
      ]
    );

    expect(customFields).toEqual({
      dav: 2473289,
      "data-da-dav": "2026-06-08T00:00:00.000Z",
      hora: "14:30",
      telefone: "48999999999",
      "nome-do-comprador": "Cliente",
      vendedor: "Vendedor"
    });
  });

  it("matches panel fields by display name regardless of hyphen or underscore keys", () => {
    expect(
      matchSemanticField({
        key: "data-da-dav",
        type: "DATE",
        name: "Data da Dav"
      })
    ).toBe("date");

    expect(
      matchSemanticField({
        key: "hora",
        type: "TIME",
        name: "Hora"
      })
    ).toBe("time");

    expect(normalizeFieldToken("nome_do_comprador")).toBe("nome do comprador");
  });

  it("formats TIME custom fields as HH:mm because the CRM rejects seconds", () => {
    const customFields = buildCustomFieldsForPanel(
      {
        dav_id: 2473289,
        opening_time: "10:19:00"
      },
      [{ key: "hora", type: "TIME", name: "Hora" }]
    );

    expect(customFields).toEqual({ hora: "10:19" });
  });

  it("lists semantic fields that are still missing from the panel", () => {
    const missingFields = listMissingSemanticFields([
      { key: "dav", type: "INTEGER", name: "Dav" },
      { key: "telefone", type: "STRING", name: "Telefone" }
    ]);

    expect(missingFields).toEqual(["Data da Dav", "Nome do Comprador", "Vendedor"]);
  });
});
