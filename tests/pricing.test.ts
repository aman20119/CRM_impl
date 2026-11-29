import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateDeal } from "../src/lib/pricing";

const round = (n: number) => Math.round(n * 100) / 100;

describe("calculateDeal – German VAT", () => {
  it("regular taxation: 19% VAT included in gross price", () => {
    const c = calculateDeal({ price: 11_900, purchasePrice: 8_000, taxation: "REGULAR" });
    assert.equal(round(c.net), 10_000);
    assert.equal(round(c.vat), 1_900);
    assert.equal(round(c.profit), 2_000);
    assert.equal(c.vatShownOnInvoice, true);
  });

  it("margin scheme §25a: VAT only on the margin and not shown on invoice", () => {
    const c = calculateDeal({ price: 21_190, purchasePrice: 20_000, taxation: "MARGIN" });
    assert.equal(round(c.margin), 1_190);
    assert.equal(round(c.vat), 190);
    assert.equal(round(c.profit), 1_000);
    assert.equal(c.vatShownOnInvoice, false);
  });

  it("margin scheme with negative margin owes no VAT", () => {
    const c = calculateDeal({ price: 18_000, purchasePrice: 20_000, taxation: "MARGIN" });
    assert.equal(c.vat, 0);
    assert.equal(c.profit, -2_000);
  });

  it("applies discount before tax calculation", () => {
    const c = calculateDeal({ price: 12_900, discount: 1_000, purchasePrice: 8_000, taxation: "REGULAR" });
    assert.equal(c.gross, 11_900);
    assert.equal(round(c.vat), 1_900);
  });
});
