import "server-only";
import type { CurrentUser } from "@/lib/auth";
import type { CalendarItemKind } from "@/lib/constants";
import { db } from "@/lib/db";
import { getDictionary, isLocale } from "@/i18n";

export type CalendarItem = {
  key: string;
  kind: CalendarItemKind;
  title: string;
  subtitle: string | null;
  start: string;
  end: string;
  allDay: boolean;
  href: string | null;
  owner: string | null;
  /** Editable CRM / imported appointment (opens the event dialog). */
  event: { id: string; type: string; description: string | null; location: string | null; userId: string; person: string | null; vehicleId: string | null; source: string } | null;
  /** Can be dragged to another day. */
  movable: boolean;
};

const MIN = 60_000;
const DAY = 86_400_000;
const isManager = (u: CurrentUser) => u.role === "OWNER" || u.role === "MANAGER";
const fullName = (p?: { firstName: string; lastName: string } | null) => (p ? `${p.firstName} ${p.lastName}` : null);
const car = (v: { make: string; model: string }) => `${v.make} ${v.model}`;

export async function getCalendarItems(user: CurrentUser, from: Date, to: Date, scope: "mine" | "all"): Promise<CalendarItem[]> {
  const t = getDictionary(isLocale(user.locale) ? user.locale : "de");
  const mine = scope === "mine";
  const canDrive = user.role !== "ACCOUNTING";

  const [events, drives, deals, followUps, tasks, inspections] = await Promise.all([
    db.calendarEvent.findMany({
      where: {
        startAt: { lt: to },
        endAt: { gt: from },
        OR: mine ? [{ userId: user.id }] : [{ userId: user.id }, { connectionId: null }],
      },
      include: { user: { select: { name: true } } },
    }),
    db.testDrive.findMany({
      where: { scheduledAt: { gte: from, lt: to }, status: { not: "CANCELLED" }, ...(mine ? { salespersonId: user.id } : {}) },
      include: {
        vehicle: { select: { make: true, model: true } },
        lead: { select: { firstName: true, lastName: true } },
        customer: { select: { firstName: true, lastName: true } },
        salesperson: { select: { name: true } },
      },
    }),
    db.deal.findMany({
      where: { deliveryDate: { gte: from, lt: to }, stage: { not: "LOST" }, ...(mine ? { salespersonId: user.id } : {}) },
      include: { vehicle: { select: { make: true, model: true } }, customer: { select: { firstName: true, lastName: true } }, salesperson: { select: { name: true } } },
    }),
    db.lead.findMany({
      where: { nextFollowUp: { gte: from, lt: to }, status: { notIn: ["WON", "LOST"] }, ...(mine ? { assignedToId: user.id } : {}) },
      select: { id: true, firstName: true, lastName: true, nextFollowUp: true, assignedTo: { select: { name: true } } },
    }),
    db.activity.findMany({
      where: { dueAt: { gte: from, lt: to }, done: false, ...(mine ? { userId: user.id } : {}) },
      select: { id: true, subject: true, dueAt: true, leadId: true, customerId: true, dealId: true, user: { select: { name: true } } },
    }),
    db.vehicle.findMany({
      where: { nextInspection: { gte: from, lt: to }, status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT"] } },
      select: { id: true, make: true, model: true, nextInspection: true },
    }),
  ]);

  const items: CalendarItem[] = [];
  for (const e of events) {
    const external = e.source !== "CRM";
    items.push({
      key: `EVENT:${e.id}`,
      kind: external ? "EXTERNAL" : "EVENT",
      title: e.title,
      subtitle: e.location,
      start: e.startAt.toISOString(),
      end: e.endAt.toISOString(),
      allDay: e.allDay,
      href: null,
      owner: e.user.name,
      event: {
        id: e.id, type: e.type, description: e.description, location: e.location, userId: e.userId, source: e.source, vehicleId: e.vehicleId,
        person: e.leadId ? `lead:${e.leadId}` : e.customerId ? `customer:${e.customerId}` : null,
      },
      movable: e.userId === user.id || (!external && isManager(user)),
    });
  }
  for (const d of drives) {
    items.push({
      key: `TEST_DRIVE:${d.id}`,
      kind: "TEST_DRIVE",
      title: `${t.calendar.kinds.TEST_DRIVE} · ${car(d.vehicle)}`,
      subtitle: fullName(d.customer ?? d.lead),
      start: d.scheduledAt.toISOString(),
      end: new Date(d.scheduledAt.getTime() + d.durationMin * MIN).toISOString(),
      allDay: false,
      href: "/test-drives",
      owner: d.salesperson?.name ?? null,
      event: null,
      movable: canDrive && d.status === "SCHEDULED",
    });
  }
  for (const d of deals) {
    items.push({
      key: `DELIVERY:${d.id}`,
      kind: "DELIVERY",
      title: `${t.calendar.kinds.DELIVERY} · ${car(d.vehicle)}`,
      subtitle: `${d.number} · ${fullName(d.customer)}`,
      start: d.deliveryDate!.toISOString(),
      end: new Date(d.deliveryDate!.getTime() + DAY).toISOString(),
      allDay: true,
      href: `/deals/${d.id}`,
      owner: d.salesperson?.name ?? null,
      event: null,
      movable: false,
    });
  }
  for (const l of followUps) {
    items.push({
      key: `FOLLOW_UP:${l.id}`,
      kind: "FOLLOW_UP",
      title: `${t.calendar.kinds.FOLLOW_UP} · ${l.firstName} ${l.lastName}`,
      subtitle: null,
      start: l.nextFollowUp!.toISOString(),
      end: new Date(l.nextFollowUp!.getTime() + 15 * MIN).toISOString(),
      allDay: false,
      href: `/leads/${l.id}`,
      owner: l.assignedTo?.name ?? null,
      event: null,
      movable: false,
    });
  }
  for (const a of tasks) {
    items.push({
      key: `TASK:${a.id}`,
      kind: "TASK",
      title: a.subject,
      subtitle: null,
      start: a.dueAt!.toISOString(),
      end: new Date(a.dueAt!.getTime() + 15 * MIN).toISOString(),
      allDay: false,
      href: a.leadId ? `/leads/${a.leadId}` : a.customerId ? `/customers/${a.customerId}` : a.dealId ? `/deals/${a.dealId}` : null,
      owner: a.user?.name ?? null,
      event: null,
      movable: false,
    });
  }
  for (const v of inspections) {
    items.push({
      key: `INSPECTION:${v.id}`,
      kind: "INSPECTION",
      title: `${t.calendar.kinds.INSPECTION} · ${car(v)}`,
      subtitle: null,
      start: v.nextInspection!.toISOString(),
      end: new Date(v.nextInspection!.getTime() + DAY).toISOString(),
      allDay: true,
      href: `/vehicles/${v.id}`,
      owner: null,
      event: null,
      movable: false,
    });
  }
  return items.sort((a, b) => a.start.localeCompare(b.start));
}
