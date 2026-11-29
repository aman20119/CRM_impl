import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { getDictionary, isLocale } from "@/i18n";
import { COMPANY } from "@/lib/company";
import { CALENDAR_PROVIDERS, type CalendarProviderId } from "@/lib/constants";
import { contentHash, dateOnly, berlinDate, resolvePull, type EventContent, type LinkSourceType } from "./core";
import { decryptSecret, encryptSecret, hasEncryptionKey } from "./crypto";
import { CursorExpiredError, PROVIDERS, ProviderAuthError } from "./providers";

const DAY = 86_400_000;
const LOCK_MS = 2 * 60_000;
const CURSOR_MAX_AGE = 7 * DAY;
export const AUTO_SYNC_AFTER_MS = 2 * 60_000;

export function appUrl() {
  const url = process.env.APP_URL?.replace(/\/$/, "");
  return url && /^https?:\/\//.test(url) ? url : null;
}

export function redirectUri(provider: CalendarProviderId) {
  return `${appUrl()}/api/calendar/callback/${provider.toLowerCase()}`;
}

/** A provider is usable when its OAuth app, the token encryption key and APP_URL are configured. */
export function isProviderReady(provider: CalendarProviderId) {
  return PROVIDERS[provider].isConfigured() && hasEncryptionKey() && !!appUrl();
}

const anyProviderReady = () => CALENDAR_PROVIDERS.some(isProviderReady);

function syncWindow() {
  return { from: new Date(Date.now() - 30 * DAY), to: new Date(Date.now() + 365 * DAY) };
}

type Connection = NonNullable<Awaited<ReturnType<typeof loadConnection>>>;

function loadConnection(id: string) {
  return db.calendarConnection.findUnique({ where: { id }, include: { user: { select: { id: true, locale: true } } } });
}

async function accessToken(conn: Connection) {
  if (conn.expiresAt.getTime() - Date.now() > 60_000) return decryptSecret(conn.accessToken);
  const fresh = await PROVIDERS[conn.provider as CalendarProviderId].refresh(decryptSecret(conn.refreshToken));
  await db.calendarConnection.update({
    where: { id: conn.id },
    data: {
      accessToken: encryptSecret(fresh.accessToken),
      expiresAt: fresh.expiresAt,
      ...(fresh.refreshToken ? { refreshToken: encryptSecret(fresh.refreshToken) } : {}),
    },
  });
  return fresh.accessToken;
}

type PushItem = { sourceType: LinkSourceType; sourceId: string; content: EventContent };

const eventContent = (e: { title: string; description: string | null; location: string | null; startAt: Date; endAt: Date; allDay: boolean }): EventContent => ({
  title: e.title, description: e.description, location: e.location, start: e.startAt, end: e.endAt, allDay: e.allDay,
});

/** Everything of this user that belongs in their external calendar. */
async function pushItems(conn: Connection): Promise<PushItem[]> {
  const { from, to } = syncWindow();
  const t = getDictionary(isLocale(conn.user.locale) ? conn.user.locale : "de");
  const base = appUrl() ?? "";
  const address = `${COMPANY.name}, ${COMPANY.street}, ${COMPANY.zipCity}`;
  const name = (p?: { firstName: string; lastName: string } | null) => (conn.shareCustomerNames && p ? ` · ${p.firstName} ${p.lastName}` : "");

  const [events, drives, deals] = await Promise.all([
    db.calendarEvent.findMany({
      where: { userId: conn.userId, OR: [{ connectionId: null }, { connectionId: conn.id }], endAt: { gte: from }, startAt: { lte: to } },
    }),
    db.testDrive.findMany({
      where: { salespersonId: conn.userId, status: "SCHEDULED", scheduledAt: { gte: from, lte: to } },
      include: { vehicle: { select: { make: true, model: true } }, lead: { select: { firstName: true, lastName: true } }, customer: { select: { firstName: true, lastName: true } } },
    }),
    db.deal.findMany({
      where: { salespersonId: conn.userId, stage: { not: "LOST" }, deliveryDate: { gte: from, lte: to } },
      include: { vehicle: { select: { make: true, model: true } }, customer: { select: { firstName: true, lastName: true } } },
    }),
  ]);

  return [
    ...events.map((e) => ({ sourceType: "EVENT" as const, sourceId: e.id, content: eventContent(e) })),
    ...drives.map((d) => ({
      sourceType: "TEST_DRIVE" as const,
      sourceId: d.id,
      content: {
        title: `${t.calendar.kinds.TEST_DRIVE} · ${d.vehicle.make} ${d.vehicle.model}${name(d.customer ?? d.lead)}`,
        description: `${t.app.name}: ${base}/test-drives`,
        location: address,
        start: d.scheduledAt,
        end: new Date(d.scheduledAt.getTime() + d.durationMin * 60_000),
        allDay: false,
      },
    })),
    ...deals.map((d) => {
      const day = dateOnly(berlinDate(d.deliveryDate!));
      return {
        sourceType: "DELIVERY" as const,
        sourceId: d.id,
        content: {
          title: `${t.calendar.kinds.DELIVERY} · ${d.vehicle.make} ${d.vehicle.model} · ${d.number}${name(d.customer)}`,
          description: `${t.app.name}: ${base}/deals/${d.id}`,
          location: address,
          start: day,
          end: new Date(day.getTime() + DAY),
          allDay: true,
        },
      };
    }),
  ];
}

/** Whether a linked CRM item (outside the current window) still exists and should stay in the external calendar. */
async function stillLinked(conn: Connection, sourceType: string, id: string) {
  if (sourceType === "EVENT") return !!(await db.calendarEvent.findFirst({ where: { id, userId: conn.userId }, select: { id: true } }));
  if (sourceType === "TEST_DRIVE") return !!(await db.testDrive.findFirst({ where: { id, salespersonId: conn.userId, status: "SCHEDULED" }, select: { id: true } }));
  return !!(await db.deal.findFirst({ where: { id, salespersonId: conn.userId, stage: { not: "LOST" }, deliveryDate: { not: null } }, select: { id: true } }));
}

/** Two-way sync of one connection: pull remote changes, then push CRM items. Safe to call concurrently (row lock). */
export async function syncConnection(connectionId: string) {
  const now = new Date();
  const locked = await db.calendarConnection.updateMany({
    where: { id: connectionId, OR: [{ syncLockedUntil: null }, { syncLockedUntil: { lt: now } }] },
    data: { syncLockedUntil: new Date(now.getTime() + LOCK_MS) },
  });
  if (locked.count === 0) return "BUSY" as const;

  const conn = await loadConnection(connectionId);
  if (!conn) return "GONE" as const;
  const provider = PROVIDERS[conn.provider as CalendarProviderId];
  try {
    if (!isProviderReady(conn.provider as CalendarProviderId)) return "NOT_CONFIGURED" as const;
    const token = await accessToken(conn);
    const window = syncWindow();

    // ---- pull
    const cursorFresh = conn.cursor && conn.cursorAt && now.getTime() - conn.cursorAt.getTime() < CURSOR_MAX_AGE;
    let cursorAt = cursorFresh ? conn.cursorAt : now;
    let changes;
    try {
      changes = await provider.listChanges(token, cursorFresh ? conn.cursor : null, window);
    } catch (e) {
      if (!(e instanceof CursorExpiredError)) throw e;
      cursorAt = now;
      changes = await provider.listChanges(token, null, window);
    }

    const links = new Map((await db.calendarSyncLink.findMany({ where: { connectionId: conn.id } })).map((l) => [l.externalId, l]));
    for (const remote of changes.events) {
      const link = links.get(remote.externalId) ?? null;
      if (!link && (remote.end < window.from || remote.start > window.to)) continue;
      const local = link?.sourceType === "EVENT" ? await db.calendarEvent.findUnique({ where: { id: link.sourceId } }) : null;
      const decision = resolvePull({
        remote,
        link: link ? { sourceType: link.sourceType as LinkSourceType, hash: link.hash } : null,
        local: local ? { content: eventContent(local), updatedAt: local.updatedAt } : null,
      });
      const fields = {
        title: (remote.title || "—").slice(0, 200),
        description: remote.description?.slice(0, 4000) ?? null,
        location: remote.location?.slice(0, 300) ?? null,
        startAt: remote.start,
        endAt: remote.end > remote.start ? remote.end : new Date(remote.start.getTime() + (remote.allDay ? DAY : 30 * 60_000)),
        allDay: remote.allDay,
      };
      switch (decision.action) {
        case "import": {
          const ev = await db.calendarEvent.create({ data: { ...fields, type: "OTHER", source: conn.provider, userId: conn.userId, connectionId: conn.id } });
          const created = await db.calendarSyncLink.create({ data: { connectionId: conn.id, sourceType: "EVENT", sourceId: ev.id, externalId: remote.externalId, hash: contentHash(eventContent(ev)) } });
          links.set(remote.externalId, created);
          break;
        }
        case "update-local": {
          const ev = await db.calendarEvent.update({ where: { id: link!.sourceId }, data: { ...fields, description: conn.provider === "GOOGLE" ? fields.description : local!.description } });
          await db.calendarSyncLink.update({ where: { id: link!.id }, data: { hash: contentHash(eventContent(ev)) } });
          break;
        }
        case "delete-local":
          await db.calendarEvent.delete({ where: { id: link!.sourceId } });
          await db.calendarSyncLink.delete({ where: { id: link!.id } });
          links.delete(remote.externalId);
          break;
        case "force-push":
          await db.calendarSyncLink.update({ where: { id: link!.id }, data: { hash: "" } });
          break;
        case "delete-remote":
          await provider.remove(token, remote.externalId);
          await db.calendarSyncLink.delete({ where: { id: link!.id } });
          links.delete(remote.externalId);
          break;
        case "unlink":
          await db.calendarSyncLink.delete({ where: { id: link!.id } });
          links.delete(remote.externalId);
          break;
      }
    }

    // ---- push
    const bySource = new Map((await db.calendarSyncLink.findMany({ where: { connectionId: conn.id } })).map((l) => [`${l.sourceType}:${l.sourceId}`, l]));
    const seen = new Set<string>();
    for (const item of await pushItems(conn)) {
      const key = `${item.sourceType}:${item.sourceId}`;
      seen.add(key);
      const link = bySource.get(key);
      const hash = contentHash(item.content);
      if (link && link.hash === hash) continue;
      const externalId = await provider.upsert(token, link?.externalId ?? null, item.content);
      await db.calendarSyncLink.upsert({
        where: { connectionId_sourceType_sourceId: { connectionId: conn.id, sourceType: item.sourceType, sourceId: item.sourceId } },
        create: { connectionId: conn.id, sourceType: item.sourceType, sourceId: item.sourceId, externalId, hash },
        update: { externalId, hash },
      });
    }
    for (const [key, link] of bySource) {
      if (seen.has(key) || (await stillLinked(conn, link.sourceType, link.sourceId))) continue;
      await provider.remove(token, link.externalId);
      await db.calendarSyncLink.delete({ where: { id: link.id } });
    }

    await db.calendarConnection.update({ where: { id: conn.id }, data: { cursor: changes.cursor, cursorAt, lastSyncAt: new Date(), status: "OK" } });
    return "OK" as const;
  } catch (e) {
    const status = e instanceof ProviderAuthError ? "AUTH_ERROR" : "ERROR";
    console.error(`[calendar] sync ${conn.provider} failed:`, e instanceof Error ? e.message : "unknown");
    await db.calendarConnection.update({ where: { id: conn.id }, data: { status } });
    return status;
  } finally {
    await db.calendarConnection.updateMany({ where: { id: connectionId }, data: { syncLockedUntil: null } });
  }
}

/** Sync connections after the response has been sent (never blocks the user). */
export function scheduleCalendarSync(opts: { userIds?: (string | null | undefined)[]; staleOnly?: boolean } = {}) {
  if (!anyProviderReady()) return;
  const userIds = opts.userIds?.filter((u): u is string => !!u);
  after(async () => {
    const conns = await db.calendarConnection.findMany({
      where: {
        ...(userIds ? { userId: { in: userIds } } : {}),
        ...(opts.staleOnly ? { OR: [{ lastSyncAt: null }, { lastSyncAt: { lt: new Date(Date.now() - AUTO_SYNC_AFTER_MS) } }] } : {}),
      },
      select: { id: true },
    });
    for (const c of conns) await syncConnection(c.id);
  });
}
