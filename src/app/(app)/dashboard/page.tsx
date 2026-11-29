import type { Metadata } from "next";
import { fmt } from "@/i18n";
import { getT } from "@/i18n/server";
import { leadTemperature } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import { daysBetween } from "@/lib/utils";
import { DashboardView, type DashboardData } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

const monthStart = (offset = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() + offset);
  return d;
};

export default async function DashboardPage() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const sixMonthsAgo = monthStart(-5);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart.getTime() + 86_400_000);

  const [closedDeals, leads, stock, todayDrives, activities, upcomingDrives, contracts, deliveredMonth] = await Promise.all([
    db.deal.findMany({ where: { stage: { in: ["WON", "DELIVERED"] }, updatedAt: { gte: sixMonthsAgo } }, select: { price: true, discount: true, updatedAt: true } }),
    db.lead.findMany({ include: { vehicle: { select: { make: true, model: true } } } }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED"] } }, select: { listPrice: true, stockSince: true, nextInspection: true } }),
    db.testDrive.findMany({
      where: { scheduledAt: { gte: todayStart, lt: todayEnd } },
      include: { vehicle: { select: { make: true, model: true, variant: true } }, lead: { select: { firstName: true, lastName: true } }, customer: { select: { firstName: true, lastName: true } } },
      orderBy: { scheduledAt: "asc" },
    }),
    db.activity.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { user: { select: { name: true } }, lead: { select: { firstName: true, lastName: true } } } }),
    db.testDrive.count({ where: { status: "SCHEDULED", scheduledAt: { gte: todayStart } } }),
    db.deal.count({ where: { stage: { in: ["QUOTE", "NEGOTIATION", "CONTRACT"] } } }),
    db.deal.count({ where: { stage: "DELIVERED", updatedAt: { gte: monthStart(0) } } }),
  ]);

  const revenueFor = (from: Date, to: Date) =>
    closedDeals.filter((d) => d.updatedAt >= from && d.updatedAt < to).reduce((s, d) => s + d.price - d.discount, 0);
  const revenueMonth = revenueFor(monthStart(0), monthStart(1));
  const revenuePrev = revenueFor(monthStart(-1), monthStart(0));

  const trend = Array.from({ length: 6 }, (_, i) => {
    const from = monthStart(i - 5);
    const to = monthStart(i - 4);
    const deals = closedDeals.filter((d) => d.updatedAt >= from && d.updatedAt < to);
    return {
      month: new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { month: "short" }).format(from),
      revenue: deals.reduce((s, d) => s + d.price - d.discount, 0),
      deals: deals.length,
    };
  });

  const open = leads.filter((l) => l.status !== "WON" && l.status !== "LOST");
  const won = leads.filter((l) => l.status === "WON").length;
  const lost = leads.filter((l) => l.status === "LOST").length;
  const hot = open.filter((l) => leadTemperature(l.score) === "hot");
  const stale = open.filter((l) => (l.status === "NEW" || l.status === "CONTACTED") && daysBetween(l.updatedAt) > 3);
  const overdue = open.filter((l) => l.nextFollowUp && l.nextFollowUp < todayStart);
  const aging = stock.filter((v) => daysBetween(v.stockSince) > 90);
  const inspection = stock.filter((v) => v.nextInspection && daysBetween(new Date(), v.nextInspection) <= 60);

  const insights: DashboardData["insights"] = [];
  if (hot.length) insights.push({ tone: "hot", text: fmt(t.dashboard.insightHotLeads, { n: hot.length }), href: "/leads" });
  if (overdue.length) insights.push({ tone: "warn", text: fmt(t.dashboard.insightOverdue, { n: overdue.length }), href: "/leads" });
  if (stale.length) insights.push({ tone: "warn", text: fmt(t.dashboard.insightStaleLeads, { n: stale.length }), href: "/leads" });
  if (aging.length) insights.push({ tone: "info", text: fmt(t.dashboard.insightAgingStock, { n: aging.length }), href: "/vehicles" });
  if (inspection.length) insights.push({ tone: "info", text: fmt(t.dashboard.insightInspection, { n: inspection.length }), href: "/vehicles" });
  if (!insights.length) insights.push({ tone: "good", text: t.dashboard.insightAllGood, href: "/dashboard" });

  const data: DashboardData = {
    userName: user.name.split(" ")[0]!,
    kpis: {
      revenueMonth,
      revenueDelta: revenuePrev ? ((revenueMonth - revenuePrev) / revenuePrev) * 100 : null,
      openLeads: open.length,
      hotLeads: hot.length,
      stockValue: stock.reduce((s, v) => s + v.listPrice, 0),
      stockCount: stock.length,
      conversion: won + lost ? (won / (won + lost)) * 100 : 0,
    },
    trend,
    pipeline: LEAD_STATUSES.filter((s) => s !== "LOST").map((s) => ({ status: s, count: leads.filter((l) => l.status === s).length })),
    sources: LEAD_SOURCES.map((s) => ({ source: s, count: leads.filter((l) => l.source === s).length })).filter((s) => s.count > 0),
    insights,
    flow: [
      { label: t.dashboard.flowLeads, value: open.length, href: "/leads" },
      { label: t.dashboard.flowDrives, value: upcomingDrives, href: "/test-drives" },
      { label: t.dashboard.flowDeals, value: contracts, href: "/deals" },
      { label: t.dashboard.flowDelivered, value: deliveredMonth, href: "/deals" },
    ],
    agenda: todayDrives.map((d) => ({
      id: d.id,
      time: d.scheduledAt.toISOString(),
      vehicle: `${d.vehicle.make} ${d.vehicle.model}`,
      person: d.customer ? `${d.customer.firstName} ${d.customer.lastName}` : d.lead ? `${d.lead.firstName} ${d.lead.lastName}` : "—",
      status: d.status,
    })),
    topLeads: open
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((l) => ({ id: l.id, name: `${l.firstName} ${l.lastName}`, score: l.score, status: l.status, vehicle: l.vehicle ? `${l.vehicle.make} ${l.vehicle.model}` : null })),
    activities: activities.map((a) => ({
      id: a.id,
      type: a.type,
      subject: a.subject,
      who: a.user?.name ?? "System",
      target: a.lead ? `${a.lead.firstName} ${a.lead.lastName}` : null,
      at: a.createdAt.toISOString(),
    })),
  };

  return <DashboardView data={data} />;
}
