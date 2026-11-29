import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { leadTemperature, nextBestAction, priceInsight, scoreLead } from "../src/lib/ai";

const now = new Date();
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const baseLead = {
  source: "WEBSITE", status: "NEW", budget: null, email: null, phone: null,
  createdAt: now, updatedAt: now, nextFollowUp: null, vehicle: null,
};

describe("scoreLead", () => {
  it("scores an engaged walk-in in negotiation as hot", () => {
    const { score } = scoreLead({
      ...baseLead, source: "WALK_IN", status: "NEGOTIATION", email: "a@b.de", phone: "1",
      budget: 50_000, vehicle: { listPrice: 50_000 }, activityCount: 4, testDriveCount: 1,
    });
    assert.equal(leadTemperature(score), "hot");
  });

  it("penalises cold leads and stays within 0..100", () => {
    const { score, reasons } = scoreLead({ ...baseLead, status: "LOST", updatedAt: daysAgo(30) });
    assert.ok(score >= 0 && score <= 100);
    assert.ok(reasons.some((r) => r.key === "goingCold"));
  });
});

describe("nextBestAction", () => {
  it("flags overdue follow-ups as high urgency", () => {
    const a = nextBestAction({ ...baseLead, status: "CONTACTED", nextFollowUp: daysAgo(1) });
    assert.deepEqual(a, { key: "followUpNow", urgency: "high" });
  });

  it("suggests financing when budget is below vehicle price in negotiation", () => {
    const a = nextBestAction({ ...baseLead, status: "NEGOTIATION", budget: 40_000, vehicle: { listPrice: 50_000 } });
    assert.equal(a.key, "offerFinancing");
  });
});

describe("priceInsight", () => {
  const v = (id: string, listPrice: number, stockDays: number) => ({
    id, make: "BMW", model: "3er", year: 2022, mileageKm: 40_000, listPrice, purchasePrice: 30_000, stockSince: daysAgo(stockDays), condition: "USED",
  });

  it("recommends a reduction for aging stock priced above market", () => {
    const target = v("a", 45_000, 100);
    const r = priceInsight(target, [target, v("b", 38_000, 10), v("c", 39_000, 10)]);
    assert.equal(r.position, "above");
    assert.equal(r.recommendation, "reduce");
    assert.ok(r.suggestedPrice < target.listPrice);
  });

  it("never suggests a price below purchase price + 4%", () => {
    const target = v("a", 31_000, 120);
    const r = priceInsight(target, [target, v("b", 20_000, 5)]);
    assert.ok(r.suggestedPrice >= 30_000 * 1.04 - 100);
  });
});
