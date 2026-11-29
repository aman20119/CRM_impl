import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCalendarItems } from "@/lib/calendar/items";
import { isProviderReady, scheduleCalendarSync } from "@/lib/calendar/sync";
import { CALENDAR_VIEWS, parseYmd, viewRange, ymd, type CalendarView } from "@/lib/calendar/view";
import { CALENDAR_PROVIDERS, type CalendarProviderId } from "@/lib/constants";
import { db } from "@/lib/db";
import { CalendarViewClient } from "./calendar-view";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; scope?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const view: CalendarView = (CALENDAR_VIEWS as readonly string[]).includes(sp.view ?? "") ? (sp.view as CalendarView) : "month";
  const scope = sp.scope === "mine" || sp.scope === "all" ? sp.scope : user.role === "SALES" ? "mine" : "all";
  const anchor = parseYmd(sp.date);
  const range = viewRange(view, anchor);
  const isManager = user.role === "OWNER" || user.role === "MANAGER";

  const [items, connections, vehicles, leads, customers, users] = await Promise.all([
    getCalendarItems(user, range.from, range.to, scope),
    db.calendarConnection.findMany({ where: { userId: user.id }, select: { provider: true, lastSyncAt: true, status: true } }),
    db.vehicle.findMany({ where: { status: { not: "SOLD" } }, orderBy: { make: "asc" }, select: { id: true, make: true, model: true, variant: true } }),
    db.lead.findMany({ where: { status: { notIn: ["WON", "LOST"] } }, orderBy: { score: "desc" }, select: { id: true, firstName: true, lastName: true } }),
    db.customer.findMany({ orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
    isManager ? db.user.findMany({ where: { active: true }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);

  // Opportunistic background sync so external changes show up without a cron job.
  scheduleCalendarSync({ userIds: [user.id], staleOnly: true });

  return (
    <CalendarViewClient
      view={view}
      scope={scope}
      date={ymd(anchor)}
      items={items}
      currentUserId={user.id}
      canManage={isManager}
      canDrive={user.role !== "ACCOUNTING"}
      connections={connections.map((c) => ({ provider: c.provider as CalendarProviderId, status: c.status, lastSyncAt: c.lastSyncAt?.toISOString() ?? null }))}
      integrationAvailable={CALENDAR_PROVIDERS.some(isProviderReady)}
      vehicles={vehicles.map((v) => ({ value: v.id, label: `${v.make} ${v.model} ${v.variant ?? ""}`.trim() }))}
      people={[
        ...leads.map((l) => ({ value: `lead:${l.id}`, label: `Lead · ${l.firstName} ${l.lastName}` })),
        ...customers.map((c) => ({ value: `customer:${c.id}`, label: `${c.firstName} ${c.lastName}` })),
      ]}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
