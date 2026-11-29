"use server";

import { z } from "zod";
import { fmt } from "@/i18n";
import { getT } from "@/i18n/server";
import { leadTemperature, priceInsight } from "@/lib/ai";
import { assertUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatEUR } from "@/lib/utils";

export type SearchHit = { type: "lead" | "customer" | "vehicle" | "deal"; id: string; title: string; subtitle: string; href: string };

export async function globalSearch(raw: string): Promise<SearchHit[]> {
  await assertUser();
  const q = z.string().trim().min(2).max(80).safeParse(raw);
  if (!q.success) return [];
  const term = q.data;

  const [leads, customers, vehicles, deals] = await Promise.all([
    db.lead.findMany({
      where: { OR: [{ firstName: { contains: term } }, { lastName: { contains: term } }, { email: { contains: term } }] },
      take: 5,
      select: { id: true, firstName: true, lastName: true, status: true },
    }),
    db.customer.findMany({
      where: { OR: [{ firstName: { contains: term } }, { lastName: { contains: term } }, { company: { contains: term } }, { email: { contains: term } }] },
      take: 5,
      select: { id: true, firstName: true, lastName: true, company: true, city: true },
    }),
    db.vehicle.findMany({
      where: { OR: [{ make: { contains: term } }, { model: { contains: term } }, { vin: { contains: term } }, { variant: { contains: term } }] },
      take: 5,
      select: { id: true, make: true, model: true, variant: true, vin: true },
    }),
    db.deal.findMany({ where: { number: { contains: term } }, take: 3, select: { id: true, number: true, stage: true } }),
  ]);

  return [
    ...leads.map((l) => ({ type: "lead" as const, id: l.id, title: `${l.firstName} ${l.lastName}`, subtitle: l.status, href: `/leads/${l.id}` })),
    ...customers.map((c) => ({ type: "customer" as const, id: c.id, title: `${c.firstName} ${c.lastName}`, subtitle: c.company ?? c.city ?? "", href: `/customers/${c.id}` })),
    ...vehicles.map((v) => ({ type: "vehicle" as const, id: v.id, title: `${v.make} ${v.model} ${v.variant ?? ""}`.trim(), subtitle: v.vin, href: `/vehicles/${v.id}` })),
    ...deals.map((d) => ({ type: "deal" as const, id: d.id, title: d.number, subtitle: d.stage, href: `/deals/${d.id}` })),
  ];
}

export type AssistantItem = { title: string; subtitle: string; href: string; badge?: string; tone?: "hot" | "warm" | "cold" | "info" };
export type AssistantAnswer = { text: string; items: AssistantItem[] };

const INTENTS: { key: "hot" | "discount" | "today" | "month"; patterns: RegExp }[] = [
  { key: "hot", patterns: /(hot|heiß|heiss|best|top|lead|priorit)/i },
  { key: "discount", patterns: /(discount|reduc|price|preis|rabatt|günstig|standzeit|aging|old stock|lange)/i },
  { key: "today", patterns: /(today|heute|agenda|termin|schedule|probefahrt|test ?drive)/i },
  { key: "month", patterns: /(month|monat|revenue|umsatz|performance|läuft|going|kpi)/i },
];

/**
 * On-premise assistant: intent detection + live database queries.
 * Designed to be swapped for an EU-hosted LLM with tool-calling later without changing the UI contract.
 */
export async function askAssistant(raw: string): Promise<AssistantAnswer> {
  await assertUser();
  const { t, locale } = await getT();
  const question = z.string().trim().min(1).max(300).safeParse(raw);
  if (!question.success) return { text: t.ai.answerUnknown, items: [] };
  const intent = INTENTS.find((i) => i.patterns.test(question.data))?.key;

  if (intent === "hot") {
    const leads = await db.lead.findMany({
      where: { status: { notIn: ["WON", "LOST"] } },
      orderBy: { score: "desc" },
      take: 5,
      include: { vehicle: { select: { make: true, model: true } } },
    });
    return {
      text: leads.length ? t.ai.answerHotLeads : t.ai.answerNothing,
      items: leads.map((l) => ({
        title: `${l.firstName} ${l.lastName}`,
        subtitle: l.vehicle ? `${l.vehicle.make} ${l.vehicle.model} · ${t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus]}` : t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus],
        href: `/leads/${l.id}`,
        badge: String(l.score),
        tone: leadTemperature(l.score),
      })),
    };
  }

  if (intent === "discount") {
    const pool = await db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED"] } } });
    const ranked = pool
      .map((v) => ({ v, p: priceInsight(v, pool) }))
      .filter(({ p }) => p.recommendation === "reduce" || p.daysInStock > 60)
      .sort((a, b) => b.p.daysInStock - a.p.daysInStock)
      .slice(0, 5);
    return {
      text: ranked.length ? t.ai.answerDiscount : t.ai.answerNothing,
      items: ranked.map(({ v, p }) => ({
        title: `${v.make} ${v.model} ${v.variant ?? ""}`.trim(),
        subtitle: `${p.daysInStock} ${t.ai.daysInStock} · ${formatEUR(v.listPrice, locale)} → ${formatEUR(p.suggestedPrice, locale)}`,
        href: `/vehicles/${v.id}`,
        badge: `${p.daysInStock}d`,
        tone: "info",
      })),
    };
  }

  if (intent === "today") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86_400_000);
    const [drives, followUps] = await Promise.all([
      db.testDrive.findMany({
        where: { scheduledAt: { gte: start, lt: end }, status: "SCHEDULED" },
        include: { vehicle: true, lead: true, customer: true },
        orderBy: { scheduledAt: "asc" },
      }),
      db.lead.findMany({ where: { nextFollowUp: { gte: start, lt: end }, status: { notIn: ["WON", "LOST"] } }, take: 5 }),
    ]);
    const items: AssistantItem[] = [
      ...drives.map((d) => ({
        title: `${formatDate(d.scheduledAt, locale, true).split(", ").pop()} · ${d.vehicle.make} ${d.vehicle.model}`,
        subtitle: d.customer ? `${d.customer.firstName} ${d.customer.lastName}` : d.lead ? `${d.lead.firstName} ${d.lead.lastName}` : "",
        href: "/test-drives",
        badge: t.nav.testDrives,
        tone: "info" as const,
      })),
      ...followUps.map((l) => ({ title: `${l.firstName} ${l.lastName}`, subtitle: t.leads.nextFollowUp, href: `/leads/${l.id}`, badge: "Follow-up", tone: "warm" as const })),
    ];
    return { text: items.length ? t.ai.answerToday : t.ai.answerNothing, items };
  }

  if (intent === "month") {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const [won, leads] = await Promise.all([
      db.deal.findMany({ where: { stage: { in: ["WON", "DELIVERED"] }, updatedAt: { gte: start } }, select: { price: true, discount: true } }),
      db.lead.count({ where: { createdAt: { gte: start } } }),
    ]);
    const revenue = won.reduce((s, d) => s + d.price - d.discount, 0);
    return { text: fmt(t.ai.answerMonth, { deals: won.length, revenue: formatEUR(revenue, locale), leads }), items: [] };
  }

  return { text: t.ai.answerUnknown, items: [] };
}
