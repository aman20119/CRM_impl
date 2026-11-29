import type { CalendarProviderId } from "@/lib/constants";
import { berlinDate, dateOnly, type EventContent, type RemoteEvent } from "./core";

export class ProviderAuthError extends Error {
  constructor() { super("PROVIDER_AUTH"); }
}
export class CursorExpiredError extends Error {
  constructor() { super("CURSOR_EXPIRED"); }
}

export type Tokens = { accessToken: string; refreshToken?: string; expiresAt: Date };

export interface CalendarProvider {
  id: CalendarProviderId;
  isConfigured(): boolean;
  authUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(p: { code: string; codeVerifier: string; redirectUri: string }): Promise<Tokens & { refreshToken: string; email: string }>;
  refresh(refreshToken: string): Promise<Tokens>;
  /** Changes since `cursor` (or a full listing of the sync window when cursor is null). */
  listChanges(accessToken: string, cursor: string | null, window: { from: Date; to: Date }): Promise<{ events: RemoteEvent[]; cursor: string }>;
  upsert(accessToken: string, externalId: string | null, content: EventContent): Promise<string>;
  remove(accessToken: string, externalId: string): Promise<void>;
}

const TIMEOUT = 15_000;
const DAY = 86_400_000;

async function call(url: string, init: RequestInit & { token?: string } = {}) {
  const { token, headers, ...rest } = init;
  return fetch(url, {
    ...rest,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(rest.body && typeof rest.body === "string" ? { "Content-Type": "application/json" } : {}), ...headers },
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  });
}

async function ensureOk(res: Response, context: string) {
  if (res.status === 401) throw new ProviderAuthError();
  if (!res.ok) throw new Error(`${context} failed (HTTP ${res.status})`);
  return res;
}

async function tokenRequest(url: string, body: Record<string, string>) {
  const res = await fetch(url, { method: "POST", body: new URLSearchParams(body), signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !json.access_token) {
    if (json.error === "invalid_grant" || res.status === 400 || res.status === 401) throw new ProviderAuthError();
    throw new Error(`Token request failed (HTTP ${res.status})`);
  }
  return { accessToken: json.access_token, refreshToken: json.refresh_token, expiresAt: new Date(Date.now() + (json.expires_in ?? 3600) * 1000) };
}

const allDayRange = (c: EventContent) => ({ start: berlinDate(c.start), end: berlinDate(c.end) > berlinDate(c.start) ? berlinDate(c.end) : berlinDate(new Date(c.start.getTime() + DAY)) });

/* ------------------------------------------------------------------ Google */

const G_CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type GoogleEvent = {
  id: string; status?: string; summary?: string; description?: string; location?: string; updated?: string;
  start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string };
};

function fromGoogle(e: GoogleEvent): RemoteEvent {
  const allDay = !!e.start?.date;
  return {
    externalId: e.id,
    cancelled: e.status === "cancelled",
    updatedAt: e.updated ? new Date(e.updated) : new Date(0),
    title: e.summary ?? "",
    description: e.description ?? null,
    location: e.location ?? null,
    allDay,
    start: allDay ? dateOnly(e.start!.date!) : new Date(e.start?.dateTime ?? 0),
    end: allDay ? dateOnly(e.end?.date ?? e.start!.date!) : new Date(e.end?.dateTime ?? e.start?.dateTime ?? 0),
  };
}

function toGoogle(c: EventContent) {
  const range = c.allDay ? allDayRange(c) : null;
  return {
    summary: c.title,
    description: c.description ?? "",
    location: c.location ?? "",
    start: range ? { date: range.start, dateTime: null } : { dateTime: c.start.toISOString(), timeZone: "Europe/Berlin", date: null },
    end: range ? { date: range.end, dateTime: null } : { dateTime: c.end.toISOString(), timeZone: "Europe/Berlin", date: null },
  };
}

export const google: CalendarProvider = {
  id: "GOOGLE",
  isConfigured: () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  authUrl: ({ state, codeChallenge, redirectUri }) =>
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code",
      scope: "openid email https://www.googleapis.com/auth/calendar.events",
      access_type: "offline", prompt: "consent", include_granted_scopes: "true",
      state, code_challenge: codeChallenge, code_challenge_method: "S256",
    }),
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    const tokens = await tokenRequest("https://oauth2.googleapis.com/token", {
      code, code_verifier: codeVerifier, redirect_uri: redirectUri, grant_type: "authorization_code",
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    });
    if (!tokens.refreshToken) throw new ProviderAuthError();
    const info = (await (await ensureOk(await call("https://openidconnect.googleapis.com/v1/userinfo", { token: tokens.accessToken }), "Google userinfo")).json()) as { email?: string };
    return { ...tokens, refreshToken: tokens.refreshToken, email: info.email ?? "Google" };
  },
  refresh: (refreshToken) =>
    tokenRequest("https://oauth2.googleapis.com/token", {
      refresh_token: refreshToken, grant_type: "refresh_token",
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  async listChanges(token, cursor, window) {
    const events: RemoteEvent[] = [];
    let pageToken: string | undefined;
    for (;;) {
      const params = new URLSearchParams({ singleEvents: "true", showDeleted: "true", maxResults: "250" });
      if (cursor) params.set("syncToken", cursor);
      else params.set("timeMin", window.from.toISOString());
      if (pageToken) params.set("pageToken", pageToken);
      const res = await call(`${G_CAL}?${params}`, { token });
      if (res.status === 410) throw new CursorExpiredError();
      const json = (await (await ensureOk(res, "Google list")).json()) as { items?: GoogleEvent[]; nextPageToken?: string; nextSyncToken?: string };
      events.push(...(json.items ?? []).map(fromGoogle));
      if (json.nextPageToken) { pageToken = json.nextPageToken; continue; }
      if (!json.nextSyncToken) throw new Error("Google list returned no sync token");
      return { events, cursor: json.nextSyncToken };
    }
  },
  async upsert(token, externalId, content) {
    const body = JSON.stringify(toGoogle(content));
    if (externalId) {
      const res = await call(`${G_CAL}/${encodeURIComponent(externalId)}`, { method: "PATCH", token, body });
      if (res.ok) return externalId;
      if (res.status !== 404 && res.status !== 410) await ensureOk(res, "Google update");
    }
    const res = await ensureOk(await call(G_CAL, { method: "POST", token, body }), "Google create");
    return ((await res.json()) as { id: string }).id;
  },
  async remove(token, externalId) {
    const res = await call(`${G_CAL}/${encodeURIComponent(externalId)}`, { method: "DELETE", token });
    if (res.status !== 404 && res.status !== 410) await ensureOk(res, "Google delete");
  },
};

/* --------------------------------------------------------------- Microsoft */

const GRAPH = "https://graph.microsoft.com/v1.0";
const msTenant = () => process.env.MICROSOFT_TENANT_ID || "common";
const MS_SCOPE = "offline_access openid email User.Read Calendars.ReadWrite";
const MS_HEADERS = { Prefer: 'outlook.timezone="UTC", odata.maxpagesize=100' };

type GraphEvent = {
  id: string; subject?: string; bodyPreview?: string; isAllDay?: boolean; isCancelled?: boolean; lastModifiedDateTime?: string;
  location?: { displayName?: string }; start?: { dateTime: string }; end?: { dateTime: string }; "@removed"?: unknown;
};

const utc = (dt?: string) => new Date(dt ? (dt.endsWith("Z") ? dt : `${dt}Z`) : 0);

function fromGraph(e: GraphEvent): RemoteEvent {
  const allDay = !!e.isAllDay;
  const start = utc(e.start?.dateTime);
  const end = utc(e.end?.dateTime ?? e.start?.dateTime);
  return {
    externalId: e.id,
    cancelled: !!e["@removed"] || !!e.isCancelled,
    updatedAt: e.lastModifiedDateTime ? new Date(e.lastModifiedDateTime) : new Date(0),
    title: e.subject ?? "",
    description: e.bodyPreview ?? null,
    location: e.location?.displayName || null,
    allDay,
    start: allDay ? dateOnly(berlinDate(start)) : start,
    end: allDay ? dateOnly(berlinDate(end)) : end,
  };
}

function toGraph(c: EventContent) {
  const range = c.allDay ? allDayRange(c) : null;
  const tz = range ? "W. Europe Standard Time" : "UTC";
  const iso = (d: Date) => d.toISOString().slice(0, 19);
  return {
    subject: c.title,
    body: { contentType: "text", content: c.description ?? "" },
    location: { displayName: c.location ?? "" },
    isAllDay: c.allDay,
    start: { dateTime: range ? `${range.start}T00:00:00` : iso(c.start), timeZone: tz },
    end: { dateTime: range ? `${range.end}T00:00:00` : iso(c.end), timeZone: tz },
  };
}

export const microsoft: CalendarProvider = {
  id: "MICROSOFT",
  isConfigured: () => !!(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
  authUrl: ({ state, codeChallenge, redirectUri }) =>
    `https://login.microsoftonline.com/${encodeURIComponent(msTenant())}/oauth2/v2.0/authorize?` +
    new URLSearchParams({
      client_id: process.env.MICROSOFT_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", response_mode: "query",
      scope: MS_SCOPE, prompt: "select_account", state, code_challenge: codeChallenge, code_challenge_method: "S256",
    }),
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    const tokens = await tokenRequest(`https://login.microsoftonline.com/${encodeURIComponent(msTenant())}/oauth2/v2.0/token`, {
      code, code_verifier: codeVerifier, redirect_uri: redirectUri, grant_type: "authorization_code", scope: MS_SCOPE,
      client_id: process.env.MICROSOFT_CLIENT_ID!, client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
    });
    if (!tokens.refreshToken) throw new ProviderAuthError();
    const me = (await (await ensureOk(await call(`${GRAPH}/me?$select=mail,userPrincipalName`, { token: tokens.accessToken }), "Graph me")).json()) as { mail?: string; userPrincipalName?: string };
    return { ...tokens, refreshToken: tokens.refreshToken, email: me.mail || me.userPrincipalName || "Microsoft" };
  },
  refresh: (refreshToken) =>
    tokenRequest(`https://login.microsoftonline.com/${encodeURIComponent(msTenant())}/oauth2/v2.0/token`, {
      refresh_token: refreshToken, grant_type: "refresh_token", scope: MS_SCOPE,
      client_id: process.env.MICROSOFT_CLIENT_ID!, client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
    }),
  async listChanges(token, cursor, window) {
    // The stored cursor is a Graph deltaLink; only ever follow links that point back to Graph.
    let url = cursor && cursor.startsWith(`${GRAPH}/`)
      ? cursor
      : `${GRAPH}/me/calendarView/delta?${new URLSearchParams({ startDateTime: window.from.toISOString(), endDateTime: window.to.toISOString() })}`;
    const events: RemoteEvent[] = [];
    for (;;) {
      const res = await call(url, { token, headers: MS_HEADERS });
      if (res.status === 410) throw new CursorExpiredError();
      const json = (await (await ensureOk(res, "Graph delta")).json()) as { value?: GraphEvent[]; "@odata.nextLink"?: string; "@odata.deltaLink"?: string };
      events.push(...(json.value ?? []).map(fromGraph));
      const next = json["@odata.nextLink"];
      if (next) {
        if (!next.startsWith(`${GRAPH}/`)) throw new Error("Unexpected Graph link");
        url = next;
        continue;
      }
      const delta = json["@odata.deltaLink"];
      if (!delta || !delta.startsWith(`${GRAPH}/`)) throw new Error("Graph delta returned no delta link");
      return { events, cursor: delta };
    }
  },
  async upsert(token, externalId, content) {
    const body = JSON.stringify(toGraph(content));
    if (externalId) {
      const res = await call(`${GRAPH}/me/events/${encodeURIComponent(externalId)}`, { method: "PATCH", token, body });
      if (res.ok) return externalId;
      if (res.status !== 404) await ensureOk(res, "Graph update");
    }
    const res = await ensureOk(await call(`${GRAPH}/me/events`, { method: "POST", token, body }), "Graph create");
    return ((await res.json()) as { id: string }).id;
  },
  async remove(token, externalId) {
    const res = await call(`${GRAPH}/me/events/${encodeURIComponent(externalId)}`, { method: "DELETE", token });
    if (res.status !== 404 && res.status !== 410) await ensureOk(res, "Graph delete");
  },
};

export const PROVIDERS: Record<CalendarProviderId, CalendarProvider> = { GOOGLE: google, MICROSOFT: microsoft };
