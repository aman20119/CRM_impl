import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkConsent, greeting, mailtoUrl, missingPlaceholders, normalizePhone, PLACEHOLDERS, renderTemplate, whatsappUrl } from "../src/lib/messaging/core";
import { DEFAULT_TEMPLATES } from "../src/lib/messaging/defaults";

describe("renderTemplate", () => {
  it("fills placeholders (with optional spaces) and blanks unknown ones", () => {
    assert.equal(renderTemplate("Hallo {{customer.firstName}}, {{ vehicle.title }}!{{unknown}}", { "customer.firstName": "Max", "vehicle.title": "BMW X5" }), "Hallo Max, BMW X5!");
  });
  it("reports placeholders without a value", () => {
    assert.deepEqual(missingPlaceholders("{{greeting}} {{testDrive.date}} {{testDrive.date}}", { greeting: "Hi" }), ["testDrive.date"]);
  });
});

describe("greeting", () => {
  it("uses formal German salutations", () => {
    assert.equal(greeting("de", { salutation: "MR", firstName: "Max", lastName: "Müller" }), "Sehr geehrter Herr Müller");
    assert.equal(greeting("de", { salutation: "MS", firstName: "Anna", lastName: "Weber" }), "Sehr geehrte Frau Weber");
    assert.equal(greeting("de", { salutation: null, firstName: "Kim", lastName: "Wolf" }), "Guten Tag Kim Wolf");
    assert.equal(greeting("en", { salutation: "MS", firstName: "Anna", lastName: "Weber" }), "Dear Ms Weber");
  });
});

describe("checkConsent (GDPR / UWG §7)", () => {
  const r = { email: "a@b.de", phone: "0171 1234567", consentEmail: false, consentWhatsapp: false };
  it("allows enquiry-related emails without advertising consent", () => {
    assert.deepEqual(checkConsent("EMAIL", false, r), { ok: true });
  });
  it("blocks advertising emails without consent", () => {
    assert.deepEqual(checkConsent("EMAIL", true, r), { ok: false, reason: "NO_CONSENT_EMAIL" });
    assert.deepEqual(checkConsent("EMAIL", true, { ...r, consentEmail: true }), { ok: true });
  });
  it("always requires WhatsApp consent and a valid number", () => {
    assert.deepEqual(checkConsent("WHATSAPP", false, r), { ok: false, reason: "NO_CONSENT_WHATSAPP" });
    assert.deepEqual(checkConsent("WHATSAPP", false, { ...r, consentWhatsapp: true }), { ok: true });
    assert.deepEqual(checkConsent("WHATSAPP", false, { ...r, phone: "12", consentWhatsapp: true }), { ok: false, reason: "NO_PHONE" });
  });
  it("needs an email address", () => {
    assert.deepEqual(checkConsent("EMAIL", false, { ...r, email: null }), { ok: false, reason: "NO_EMAIL" });
  });
});

describe("normalizePhone", () => {
  it("converts German formats to international digits", () => {
    assert.equal(normalizePhone("0171 1234567"), "491711234567");
    assert.equal(normalizePhone("+49 (171) 123-4567"), "491711234567");
    assert.equal(normalizePhone("0049 171 1234567"), "491711234567");
    assert.equal(normalizePhone("+43 664 1234567"), "436641234567");
  });
  it("rejects implausible numbers", () => {
    assert.equal(normalizePhone("1711234567"), null);
    assert.equal(normalizePhone("0171"), null);
    assert.equal(normalizePhone(null), null);
  });
});

describe("links", () => {
  it("encodes mailto with CRLF line breaks and umlauts", () => {
    const url = mailtoUrl("max@example.de", "Ihr Angebot", "Grüße\nTeam");
    assert.ok(url.startsWith("mailto:max%40example.de?subject=Ihr%20Angebot&body="));
    assert.ok(url.includes("Gr%C3%BC%C3%9Fe%0D%0ATeam"));
  });
  it("builds wa.me links", () => {
    assert.equal(whatsappUrl("491711234567", "Hallo & tschüss"), "https://wa.me/491711234567?text=Hallo%20%26%20tsch%C3%BCss");
  });
});

describe("default templates", () => {
  it("have unique keys, subjects for emails and only known placeholders", () => {
    assert.equal(new Set(DEFAULT_TEMPLATES.map((t) => t.key)).size, DEFAULT_TEMPLATES.length);
    for (const t of DEFAULT_TEMPLATES) {
      if (t.channel === "EMAIL") assert.ok(t.subject, t.key);
      for (const [, key] of `${t.subject ?? ""}${t.body}`.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) {
        assert.ok((PLACEHOLDERS as readonly string[]).includes(key!), `${t.key}: unknown {{${key}}}`);
      }
    }
  });
  it("mark marketing texts as advertising", () => {
    for (const t of DEFAULT_TEMPLATES.filter((x) => x.category === "MARKETING")) assert.equal(t.marketing, true);
  });
  it("cover both languages for every key", () => {
    const de = DEFAULT_TEMPLATES.filter((t) => t.locale === "de").map((t) => t.key.replace(/\.de$/, ""));
    const en = DEFAULT_TEMPLATES.filter((t) => t.locale === "en").map((t) => t.key.replace(/\.en$/, ""));
    assert.deepEqual(de.sort(), en.sort());
  });
});
