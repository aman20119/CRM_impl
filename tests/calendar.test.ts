import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentHash, resolvePull, type EventContent, type RemoteEvent } from "../src/lib/calendar/core";
import { decryptSecret, encryptSecret } from "../src/lib/calendar/crypto";
import { itemRange, layoutColumns, overlapsDay, viewRange } from "../src/lib/calendar/view";

const base: EventContent = { title: "Probefahrt · BMW 320d", location: "Autohaus", start: new Date("2026-12-01T09:00:00Z"), end: new Date("2026-12-01T09:30:00Z"), allDay: false };
const remote = (over: Partial<RemoteEvent> = {}): RemoteEvent => ({ ...base, externalId: "x1", cancelled: false, updatedAt: new Date("2026-12-01T08:00:00Z"), ...over });

describe("contentHash", () => {
  it("ignores descriptions and sub-minute precision (providers drop milliseconds / return HTML bodies)", () => {
    const a = contentHash({ ...base, description: "plain" });
    const b = contentHash({ ...base, description: "<p>html</p>", start: new Date(base.start.getTime() + 999) });
    assert.equal(a, b);
  });
  it("changes when the time or title changes", () => {
    assert.notEqual(contentHash(base), contentHash({ ...base, start: new Date("2026-12-01T10:00:00Z") }));
    assert.notEqual(contentHash(base), contentHash({ ...base, title: "Other" }));
  });
});

describe("resolvePull", () => {
  const hash = contentHash(base);
  it("imports unknown remote events and ignores unknown cancellations", () => {
    assert.equal(resolvePull({ remote: remote(), link: null, local: null }).action, "import");
    assert.equal(resolvePull({ remote: remote({ cancelled: true }), link: null, local: null }).action, "ignore");
  });
  it("ignores the echo of our own push", () => {
    assert.equal(resolvePull({ remote: remote(), link: { sourceType: "EVENT", hash }, local: { content: base, updatedAt: new Date() } }).action, "ignore");
  });
  it("applies remote edits to appointments unless the CRM copy is newer", () => {
    const moved = remote({ start: new Date("2026-12-01T11:00:00Z"), end: new Date("2026-12-01T11:30:00Z"), updatedAt: new Date("2026-12-01T12:00:00Z") });
    assert.equal(resolvePull({ remote: moved, link: { sourceType: "EVENT", hash }, local: { content: base, updatedAt: new Date("2026-12-01T07:00:00Z") } }).action, "update-local");
    const localEdit = { ...base, title: "Edited in CRM" };
    assert.equal(resolvePull({ remote: moved, link: { sourceType: "EVENT", hash }, local: { content: localEdit, updatedAt: new Date("2026-12-01T13:00:00Z") } }).action, "force-push");
  });
  it("deletes locally when the appointment was deleted remotely, and remotely when deleted in the CRM", () => {
    assert.equal(resolvePull({ remote: remote({ cancelled: true }), link: { sourceType: "EVENT", hash }, local: { content: base, updatedAt: new Date() } }).action, "delete-local");
    assert.equal(resolvePull({ remote: remote({ title: "changed" }), link: { sourceType: "EVENT", hash }, local: null }).action, "delete-remote");
  });
  it("keeps the CRM as master for test drives and deliveries", () => {
    assert.equal(resolvePull({ remote: remote({ title: "renamed in Google" }), link: { sourceType: "TEST_DRIVE", hash }, local: null }).action, "force-push");
    assert.equal(resolvePull({ remote: remote({ cancelled: true }), link: { sourceType: "DELIVERY", hash }, local: null }).action, "unlink");
  });
});

describe("token encryption", () => {
  it("round-trips and detects tampering", () => {
    process.env.CALENDAR_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64url");
    const sealed = encryptSecret("FAKE-TOKEN-FOR-TESTING");
    assert.notEqual(sealed, "FAKE-TOKEN-FOR-TESTING");
    assert.equal(decryptSecret(sealed), "FAKE-TOKEN-FOR-TESTING");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    assert.throws(() => decryptSecret(parts.join(".")));
  });
});

describe("calendar view helpers", () => {
  it("builds a Monday-based 6-week month grid", () => {
    const { from, to } = viewRange("month", new Date(2026, 11, 15));
    assert.equal(from.getDay(), 1);
    assert.equal(Math.round((to.getTime() - from.getTime()) / 86_400_000), 42);
    assert.ok(from <= new Date(2026, 11, 1));
  });
  it("maps all-day UTC dates to a single local day", () => {
    const r = itemRange({ start: "2026-12-03T00:00:00.000Z", end: "2026-12-04T00:00:00.000Z", allDay: true });
    assert.ok(overlapsDay(r.start, r.end, new Date(2026, 11, 3)));
    assert.ok(!overlapsDay(r.start, r.end, new Date(2026, 11, 4)));
  });
  it("puts overlapping items side by side", () => {
    const h = (n: number) => n * 3_600_000;
    const out = layoutColumns([{ id: "a", start: h(9), end: h(10) }, { id: "b", start: h(9.5), end: h(11) }, { id: "c", start: h(12), end: h(13) }]);
    const by = Object.fromEntries(out.map((o) => [o.id, o]));
    assert.deepEqual([by.a!.col, by.b!.col, by.a!.cols], [0, 1, 2]);
    assert.equal(by.c!.cols, 1);
  });
});
