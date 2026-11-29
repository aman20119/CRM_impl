"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zBool, zOptStr } from "@/lib/action";
import { assertUser, audit, type CurrentUser } from "@/lib/auth";
import { dateOnly } from "@/lib/calendar/core";
import { scheduleCalendarSync, syncConnection } from "@/lib/calendar/sync";
import { CALENDAR_EVENT_TYPES, CALENDAR_PROVIDERS } from "@/lib/constants";
import { db } from "@/lib/db";

const DAY = 86_400_000;
const zId = z.string().min(1).max(40);

const eventSchema = z
  .object({
    title: z.string().min(1).max(200),
    type: z.enum(CALENDAR_EVENT_TYPES),
    allDay: zBool,
    start: z.string().min(10).max(16),
    end: z.string().min(10).max(16),
    description: zOptStr(4000),
    location: zOptStr(300),
    person: z.string().regex(/^(lead|customer):[\w-]{1,40}$/).optional().transform((v) => v ?? null),
    vehicleId: zOptStr(40),
    userId: zOptStr(40),
  })
  .transform((d) => {
    // All-day: dates are inclusive in the form, stored as [start 00:00Z, end+1 00:00Z).
    const startAt = d.allDay ? dateOnly(d.start.slice(0, 10)) : new Date(d.start);
    const endAt = d.allDay ? new Date(dateOnly(d.end.slice(0, 10)).getTime() + DAY) : new Date(d.end);
    const [kind, personId] = d.person ? (d.person.split(":") as ["lead" | "customer", string]) : [null, null];
    return {
      title: d.title, type: d.type, allDay: d.allDay, startAt, endAt, description: d.description, location: d.location,
      vehicleId: d.vehicleId, userId: d.userId,
      leadId: kind === "lead" ? personId : null, customerId: kind === "customer" ? personId : null,
    };
  })
  .refine((d) => !Number.isNaN(d.startAt.getTime()) && !Number.isNaN(d.endAt.getTime()) && d.endAt > d.startAt, { path: ["end"], message: "END_BEFORE_START" })
  .refine((d) => d.endAt.getTime() - d.startAt.getTime() <= 31 * DAY, { path: ["end"], message: "END_BEFORE_START" });

const isManager = (u: CurrentUser) => u.role === "OWNER" || u.role === "MANAGER";

function revalidateCalendar() {
  revalidatePath("/calendar");
  revalidatePath("/settings");
}

/** Who may change an event: its owner, or a manager for CRM-created (not privately imported) events. */
async function editableEvent(user: CurrentUser, id: string) {
  const ev = await db.calendarEvent.findUnique({ where: { id: zId.parse(id) } });
  if (!ev) throw new Error("NOT_FOUND");
  if (ev.userId !== user.id && !(isManager(user) && ev.source === "CRM")) throw new Error("FORBIDDEN");
  return ev;
}

export async function createCalendarEvent(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES", "ACCOUNTING"]);
    const { userId, ...data } = eventSchema.parse(formToObject(fd));
    const ownerId = userId && isManager(user) ? userId : user.id;
    const ev = await db.calendarEvent.create({ data: { ...data, userId: ownerId, source: "CRM" } });
    await audit(user.id, "CREATE", "CalendarEvent", ev.id);
    scheduleCalendarSync({ userIds: [ownerId] });
    revalidateCalendar();
  });
}

export async function updateCalendarEvent(id: string, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser();
    const ev = await editableEvent(user, id);
    const { userId, ...data } = eventSchema.parse(formToObject(fd));
    // Re-assigning only for CRM events; imported events stay with their calendar owner.
    const ownerId = ev.source === "CRM" && userId && isManager(user) ? userId : ev.userId;
    await db.calendarEvent.update({ where: { id: ev.id }, data: { ...data, userId: ownerId } });
    await audit(user.id, "UPDATE", "CalendarEvent", ev.id);
    scheduleCalendarSync({ userIds: [ev.userId, ownerId] });
    revalidateCalendar();
  });
}

export async function deleteCalendarEvent(id: string) {
  return safeAction(async () => {
    const user = await assertUser();
    const ev = await editableEvent(user, id);
    await db.calendarEvent.delete({ where: { id: ev.id } });
    await audit(user.id, "DELETE", "CalendarEvent", ev.id);
    scheduleCalendarSync({ userIds: [ev.userId] });
    revalidateCalendar();
  });
}

/** Drag & drop in the month view: keeps the time of day and duration, changes the date. */
export async function moveCalendarEvent(id: string, isoStart: string) {
  return safeAction(async () => {
    const user = await assertUser();
    const ev = await editableEvent(user, id);
    const startAt = z.coerce.date().parse(isoStart);
    await db.calendarEvent.update({ where: { id: ev.id }, data: { startAt, endAt: new Date(startAt.getTime() + (ev.endAt.getTime() - ev.startAt.getTime())) } });
    await audit(user.id, "UPDATE", "CalendarEvent", ev.id);
    scheduleCalendarSync({ userIds: [ev.userId] });
    revalidateCalendar();
  });
}

export async function syncCalendarsNow() {
  return safeAction(async () => {
    const user = await assertUser();
    const conns = await db.calendarConnection.findMany({ where: { userId: user.id }, select: { id: true } });
    const results = [];
    for (const c of conns) results.push(await syncConnection(c.id));
    revalidateCalendar();
    if (results.some((r) => r === "AUTH_ERROR" || r === "ERROR")) throw new Error("SYNC_FAILED");
  });
}

export async function disconnectCalendar(provider: string) {
  return safeAction(async () => {
    const user = await assertUser();
    const p = z.enum(CALENDAR_PROVIDERS).parse(provider);
    const conn = await db.calendarConnection.findUnique({ where: { userId_provider: { userId: user.id, provider: p } } });
    if (!conn) throw new Error("NOT_FOUND");
    // Cascades remove imported events and sync links; events already written to the external calendar stay there.
    await db.calendarConnection.delete({ where: { id: conn.id } });
    await audit(user.id, "DISCONNECT", "CalendarConnection", conn.id);
    revalidateCalendar();
  });
}

export async function setCalendarShareNames(provider: string, share: boolean) {
  return safeAction(async () => {
    const user = await assertUser();
    const p = z.enum(CALENDAR_PROVIDERS).parse(provider);
    await db.calendarConnection.update({ where: { userId_provider: { userId: user.id, provider: p } }, data: { shareCustomerNames: z.boolean().parse(share) } });
    await audit(user.id, "UPDATE", "CalendarConnection", p);
    scheduleCalendarSync({ userIds: [user.id] });
    revalidateCalendar();
  });
}
