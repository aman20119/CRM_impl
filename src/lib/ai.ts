import { daysBetween } from "./utils";

/**
 * Autohaus AI – deterministic scoring & recommendation engine.
 * Runs fully on-premise (no customer data leaves the server, GDPR friendly).
 * The interface is designed so an EU-hosted LLM can be plugged in later.
 */

export type ScoreReason = { key: string; weight: number };

type LeadInput = {
  source: string;
  status: string;
  budget: number | null;
  email: string | null;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
  nextFollowUp: Date | null;
  vehicle?: { listPrice: number } | null;
  activityCount?: number;
  testDriveCount?: number;
};

const SOURCE_WEIGHT: Record<string, number> = {
  WALK_IN: 18,
  REFERRAL: 16,
  PHONE: 12,
  MOBILE_DE: 10,
  AUTOSCOUT24: 10,
  WEBSITE: 8,
  SOCIAL: 5,
};

const STATUS_WEIGHT: Record<string, number> = {
  NEW: 0,
  CONTACTED: 8,
  TEST_DRIVE: 18,
  NEGOTIATION: 26,
  WON: 30,
  LOST: -40,
};

export function scoreLead(lead: LeadInput): { score: number; reasons: ScoreReason[] } {
  const reasons: ScoreReason[] = [];
  const add = (key: string, weight: number) => weight !== 0 && reasons.push({ key, weight });

  add("source", SOURCE_WEIGHT[lead.source] ?? 5);
  add("stage", STATUS_WEIGHT[lead.status] ?? 0);
  if (lead.email && lead.phone) add("contactComplete", 8);
  else if (lead.email || lead.phone) add("contactPartial", 3);

  if (lead.budget && lead.vehicle) {
    const ratio = lead.budget / lead.vehicle.listPrice;
    if (ratio >= 0.95) add("budgetFits", 16);
    else if (ratio >= 0.8) add("budgetClose", 8);
    else add("budgetGap", -8);
  } else if (lead.vehicle) add("vehicleSelected", 6);

  add("engagement", Math.min(12, (lead.activityCount ?? 0) * 3));
  if ((lead.testDriveCount ?? 0) > 0) add("testDriveDone", 10);

  const idle = daysBetween(lead.updatedAt);
  if (idle <= 2) add("recentActivity", 10);
  else if (idle > 14) add("goingCold", -15);
  else if (idle > 7) add("cooling", -6);

  if (lead.nextFollowUp && lead.nextFollowUp < new Date()) add("followUpOverdue", -6);

  const score = Math.max(0, Math.min(100, Math.round(reasons.reduce((s, r) => s + r.weight, 10))));
  return { score, reasons: reasons.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)) };
}

export function leadTemperature(score: number): "hot" | "warm" | "cold" {
  return score >= 70 ? "hot" : score >= 40 ? "warm" : "cold";
}

export type NextAction = { key: string; urgency: "high" | "medium" | "low" };

export function nextBestAction(lead: LeadInput): NextAction {
  if (lead.status === "WON" || lead.status === "LOST") return { key: "none", urgency: "low" };
  if (lead.nextFollowUp && lead.nextFollowUp < new Date()) return { key: "followUpNow", urgency: "high" };
  if (lead.status === "NEW") return { key: daysBetween(lead.createdAt) >= 1 ? "callWithin1h" : "firstContact", urgency: "high" };
  if (lead.status === "CONTACTED" && !lead.testDriveCount) return { key: "offerTestDrive", urgency: "medium" };
  if (lead.status === "TEST_DRIVE") return { key: "sendQuote", urgency: "medium" };
  if (lead.status === "NEGOTIATION") {
    if (lead.budget && lead.vehicle && lead.budget < lead.vehicle.listPrice) return { key: "offerFinancing", urgency: "high" };
    return { key: "closeDeal", urgency: "high" };
  }
  return { key: "nurture", urgency: "low" };
}

type VehicleInput = {
  id: string;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  listPrice: number;
  purchasePrice: number;
  stockSince: Date;
  condition: string;
};

export type PriceInsight = {
  marketPrice: number | null;
  suggestedPrice: number;
  deltaPct: number | null;
  daysInStock: number;
  position: "above" | "fair" | "below" | "unknown";
  recommendation: "hold" | "reduce" | "raise" | "promote";
  comparables: number;
};

/** Estimates a market price from comparable stock (same make/model), normalised for age and mileage. */
export function priceInsight(vehicle: VehicleInput, pool: VehicleInput[]): PriceInsight {
  const daysInStock = daysBetween(vehicle.stockSince);
  const comps = pool.filter(
    (v) => v.id !== vehicle.id && v.make === vehicle.make && v.model === vehicle.model && v.condition === vehicle.condition,
  );

  let marketPrice: number | null = null;
  if (comps.length > 0) {
    const normalised = comps.map((c) => {
      const ageAdj = 1 + (vehicle.year - c.year) * 0.07;
      const kmAdj = 1 - ((vehicle.mileageKm - c.mileageKm) / 10_000) * 0.015;
      return c.listPrice * ageAdj * kmAdj;
    });
    marketPrice = Math.round(normalised.reduce((a, b) => a + b, 0) / normalised.length / 100) * 100;
  }

  const deltaPct = marketPrice ? ((vehicle.listPrice - marketPrice) / marketPrice) * 100 : null;
  const position: PriceInsight["position"] =
    deltaPct === null ? "unknown" : deltaPct > 5 ? "above" : deltaPct < -5 ? "below" : "fair";

  const floor = vehicle.purchasePrice * 1.04;
  let suggested = marketPrice ?? vehicle.listPrice;
  if (daysInStock > 90) suggested *= 0.95;
  else if (daysInStock > 60) suggested *= 0.97;
  const suggestedPrice = Math.round(Math.max(floor, suggested) / 100) * 100;

  let recommendation: PriceInsight["recommendation"] = "hold";
  if (daysInStock > 60 && position !== "below") recommendation = "reduce";
  else if (position === "below" && daysInStock < 30) recommendation = "raise";
  else if (daysInStock > 45) recommendation = "promote";

  return { marketPrice, suggestedPrice, deltaPct, daysInStock, position, recommendation, comparables: comps.length };
}
