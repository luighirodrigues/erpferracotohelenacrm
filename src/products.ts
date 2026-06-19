export type SoldProduct = {
  CodigoProduto?: number;
  CodigoBarras?: string;
  NomeProduto?: string;
  Unidade?: string;
  ValorUnitario?: number;
  Quantidade?: number;
  ValorTotal?: number;
};

export function parseSoldProducts(value: unknown): SoldProduct[] {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value.filter(isSoldProduct);
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.filter(isSoldProduct) : [];
    } catch {
      return [];
    }
  }

  return [];
}

export function formatSoldProductsForDescription(value: unknown): string | undefined {
  const products = parseSoldProducts(value);

  if (products.length === 0) {
    return undefined;
  }

  const lines = products.map((product, index) => {
    const name = product.NomeProduto?.trim() || `Produto ${index + 1}`;
    const quantity =
      product.Quantidade === undefined
        ? undefined
        : `${formatQuantity(product.Quantidade)}${product.Unidade ? ` ${product.Unidade}` : ""}`.trim();
    const total = product.ValorTotal === undefined ? undefined : formatCurrency(product.ValorTotal);
    const parts = [name, quantity, total].filter(Boolean);

    return `- ${parts.join(" | ")}`;
  });

  return ["Produtos:", ...lines].join("\n");
}

function isSoldProduct(value: unknown): value is SoldProduct {
  return typeof value === "object" && value !== null;
}

function formatQuantity(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
