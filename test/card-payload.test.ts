import { describe, expect, it } from "vitest";
import { buildCardDescription, buildCardPayload } from "../src/card-payload.js";

const panelCustomFields = [
  { key: "dav", type: "INTEGER", name: "Dav" },
  { key: "data-da-dav", type: "DATE", name: "Data da Dav" },
  { key: "hora", type: "TIME", name: "Hora" },
  { key: "telefone", type: "STRING", name: "Telefone" },
  { key: "nome-do-comprador", type: "STRING", name: "Nome do Comprador" },
  { key: "vendedor", type: "STRING", name: "Vendedor" }
];

const sampleProducts = `[{"NomeProduto":"Tubo Ind Galv 30 X 30 P 1.25mm","Unidade":"KG","Quantidade":7.2,"ValorTotal":74.10}]`;

describe("card payload", () => {
  it("maps a budget into CRM custom fields using the panel field names and keys", () => {
    const payload = buildCardPayload({
      stepId: "step-123",
      panelCustomFields,
      budget: {
        dav_id: 2470861,
        cell_phone: "48999999999",
        customer_name: "Ferraco Cliente",
        opening_date: "2026-06-08",
        opening_time: "14:30:00",
        seller_name: "Joao Vendedor",
        total: "1500.75",
        status: "OPEN"
      }
    });

    expect(payload.stepId).toBe("step-123");
    expect(payload.title).toBe("Orcamento - 2470861 - Ferraco Cliente");
    expect(payload.monetaryAmount).toBe(1500.75);
    expect(payload.description).toBeUndefined();
    expect(payload.customFields).toEqual({
      dav: 2470861,
      "data-da-dav": "2026-06-08T00:00:00.000Z",
      hora: "14:30",
      telefone: "48999999999",
      "nome-do-comprador": "Ferraco Cliente",
      vendedor: "Joao Vendedor"
    });
    expect(payload.metadata).toMatchObject({
      source: "raw.ferraco_budgets",
      budgetId: "2470861",
      automation: "open-budget-24h"
    });
  });

  it("keeps products in the description even when custom fields are populated", () => {
    const payload = buildCardPayload({
      stepId: "step-123",
      panelCustomFields,
      budget: {
        dav_id: 2470861,
        customer_name: "Ferraco Cliente",
        opening_date: "2026-06-08",
        opening_time: "14:30:00",
        list_of_sold_products: sampleProducts
      }
    });

    expect(payload.customFields?.hora).toBe("14:30");
    expect(payload.description).toBe("Produtos:\n- Tubo Ind Galv 30 X 30 P 1.25mm | 7,2 KG | R$ 74,10");
  });

  it("uses the full description as fallback when the panel has no custom fields", () => {
    const payload = buildCardPayload({
      stepId: "step-123",
      budget: {
        dav_id: 2473289,
        cell_phone: "48999999999",
        customer_name: "Ferraco Cliente",
        opening_date: "2026-06-08",
        opening_time: "14:30:00",
        seller_name: "Joao Vendedor",
        list_of_sold_products: sampleProducts
      }
    });

    expect(payload.customFields).toBeUndefined();
    expect(payload.description).toBe(
      [
        "Dav: 2473289",
        "Data da Dav: 08/06/2026",
        "Hora: 14:30",
        "Telefone: 48999999999",
        "Nome do Comprador: Ferraco Cliente",
        "Vendedor: Joao Vendedor",
        "",
        "Produtos:",
        "- Tubo Ind Galv 30 X 30 P 1.25mm | 7,2 KG | R$ 74,10"
      ].join("\n")
    );
  });

  it("builds a products-only description when custom fields are present", () => {
    expect(buildCardDescription({ list_of_sold_products: sampleProducts }, "2470861", true)).toBe(
      "Produtos:\n- Tubo Ind Galv 30 X 30 P 1.25mm | 7,2 KG | R$ 74,10"
    );
  });
});
