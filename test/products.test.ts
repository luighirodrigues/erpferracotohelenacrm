import { describe, expect, it } from "vitest";
import { formatSoldProductsForDescription, parseSoldProducts } from "../src/products.js";

const sampleProducts = `[{"CodigoProduto":1714,"NomeProduto":"Tubo Ind Galv 30 X 30 P 1.25mm","Unidade":"KG","Quantidade":7.2,"ValorTotal":74.10},{"CodigoProduto":1153,"NomeProduto":"Ferro Ca 50 12.5 1/2  Brs 12 Mts","Unidade":"KG","Quantidade":22.6,"ValorTotal":134.62}]`;

describe("sold products", () => {
  it("parses the JSON stored in list_of_sold_products", () => {
    const products = parseSoldProducts(sampleProducts);

    expect(products).toHaveLength(2);
    expect(products[0]?.NomeProduto).toBe("Tubo Ind Galv 30 X 30 P 1.25mm");
  });

  it("formats products for the card description", () => {
    expect(formatSoldProductsForDescription(sampleProducts)).toBe(
      [
        "Produtos:",
        "- Tubo Ind Galv 30 X 30 P 1.25mm | 7,2 KG | R$ 74,10",
        "- Ferro Ca 50 12.5 1/2  Brs 12 Mts | 22,6 KG | R$ 134,62"
      ].join("\n")
    );
  });
});
