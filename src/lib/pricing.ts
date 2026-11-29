import { VAT_RATE, type Taxation } from "./constants";

export type DealCalculation = {
  gross: number;
  net: number;
  vat: number;
  margin: number;
  profit: number;
  vatShownOnInvoice: boolean;
};

/**
 * German VAT handling for vehicle sales.
 * REGULAR: 19% VAT on the full sale price (Regelbesteuerung).
 * MARGIN:  §25a UStG Differenzbesteuerung – VAT only on the dealer margin, not shown on the invoice.
 */
export function calculateDeal(params: {
  price: number;
  discount?: number;
  purchasePrice: number;
  taxation: Taxation | string;
}): DealCalculation {
  const gross = Math.max(0, params.price - (params.discount ?? 0));
  if (params.taxation === "MARGIN") {
    const margin = gross - params.purchasePrice;
    const vat = margin > 0 ? margin - margin / (1 + VAT_RATE) : 0;
    return { gross, net: gross - vat, vat, margin, profit: margin - vat, vatShownOnInvoice: false };
  }
  const net = gross / (1 + VAT_RATE);
  const vat = gross - net;
  return { gross, net, vat, margin: net - params.purchasePrice, profit: net - params.purchasePrice, vatShownOnInvoice: true };
}
