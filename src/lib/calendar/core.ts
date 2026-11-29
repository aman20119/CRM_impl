import { createHash } from "node:crypto";

/** Normalised event content shared by the CRM and the external providers. */
export type EventContent = {
  title: string;
  description?: string | null;
  location?: string | null;
  start: Date;
  end: Date;
  allDay: boolean;
};

export type RemoteEvent = EventContent & {
  externalId: string;
  cancelled: boolean;
  updatedAt: Date;
};

export const TIME_ZONE = "Europe/Berlin";

/** YYYY-MM-DD of a date in Berlin time (used for all-day events). */
export function berlinDate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** UTC midnight of a YYYY-MM-DD string – how all-day dates are stored in the CRM. */
export function dateOnly(ymd: string) {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/**
 * Fingerprint of the fields both sides can represent faithfully. Descriptions are excluded because
 * Microsoft returns them as HTML, which would make every pulled event look changed.
 */
export function contentHash(c: EventContent) {
  const minute = (d: Date) => Math.floor(d.getTime() / 60_000);
  const when = c.allDay ? `${berlinDate(c.start)}/${berlinDate(c.end)}` : `${minute(c.start)}/${minute(c.end)}`;
  return createHash("sha256")
    .update([c.title.trim(), (c.location ?? "").trim(), c.allDay ? "1" : "0", when].join("\u241f"))
    .digest("base64url")
    .slice(0, 32);
}

export type LinkSourceType = "EVENT" | "TEST_DRIVE" | "DELIVERY";

export type PullDecision =
  | { action: "ignore" }
  | { action: "import" }
  | { action: "update-local" }
  | { action: "delete-local" }
  | { action: "force-push" }
  | { action: "delete-remote" }
  | { action: "unlink" };

/**
 * Decides what to do with one change coming from the external calendar.
 * - Editable CRM appointments (EVENT) are two-way: the newer side wins.
 * - Test drives and deliveries are owned by the CRM: remote edits are overwritten, remote deletes re-created.
 */
export function resolvePull(input: {
  remote: RemoteEvent;
  link: { sourceType: LinkSourceType; hash: string } | null;
  local: { content: EventContent; updatedAt: Date } | null;
}): PullDecision {
  const { remote, link, local } = input;
  if (!link) return remote.cancelled ? { action: "ignore" } : { action: "import" };

  if (link.sourceType !== "EVENT") {
    if (remote.cancelled) return { action: "unlink" };
    return contentHash(remote) === link.hash ? { action: "ignore" } : { action: "force-push" };
  }

  if (!local) return remote.cancelled ? { action: "unlink" } : { action: "delete-remote" };
  if (remote.cancelled) return { action: "delete-local" };
  const remoteHash = contentHash(remote);
  if (remoteHash === link.hash) return { action: "ignore" };
  const localChanged = contentHash(local.content) !== link.hash;
  if (localChanged && local.updatedAt > remote.updatedAt) return { action: "force-push" };
  return { action: "update-local" };
}
