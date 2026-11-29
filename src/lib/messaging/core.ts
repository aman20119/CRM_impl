/** Client-safe messaging helpers: placeholders, rendering, consent rules and link building. */

export const MESSAGE_CHANNELS = ["EMAIL", "WHATSAPP"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const TEMPLATE_CATEGORIES = ["ENQUIRY_REPLY", "TEST_DRIVE", "QUOTE", "FOLLOW_UP", "HANDOVER", "MARKETING", "GENERAL"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const PLACEHOLDERS = [
  "greeting",
  "customer.firstName",
  "customer.lastName",
  "customer.fullName",
  "vehicle.title",
  "vehicle.price",
  "vehicle.mileage",
  "vehicle.firstRegistration",
  "testDrive.date",
  "testDrive.time",
  "deal.number",
  "deal.total",
  "deal.deliveryDate",
  "user.name",
  "user.email",
  "company.name",
  "company.address",
  "company.phone",
  "company.email",
] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];
export type MessageVars = Partial<Record<Placeholder, string>>;

const TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Replaces {{placeholders}}; unknown or empty values become "" (and are reported by `missingPlaceholders`). */
export function renderTemplate(text: string, vars: MessageVars) {
  return text.replace(TOKEN, (_, key: string) => vars[key as Placeholder] ?? "");
}

export function missingPlaceholders(text: string, vars: MessageVars) {
  const missing = new Set<string>();
  for (const [, key] of text.matchAll(TOKEN)) if (!vars[key as Placeholder]) missing.add(key!);
  return [...missing];
}

/** Formal German / English salutation line used by {{greeting}}. */
export function greeting(locale: "de" | "en", p: { salutation?: string | null; firstName: string; lastName: string }) {
  if (locale === "de") {
    if (p.salutation === "MR") return `Sehr geehrter Herr ${p.lastName}`;
    if (p.salutation === "MS") return `Sehr geehrte Frau ${p.lastName}`;
    return `Guten Tag ${p.firstName} ${p.lastName}`;
  }
  if (p.salutation === "MR") return `Dear Mr ${p.lastName}`;
  if (p.salutation === "MS") return `Dear Ms ${p.lastName}`;
  return `Dear ${p.firstName} ${p.lastName}`;
}

export type Recipient = { email: string | null; phone: string | null; consentEmail: boolean; consentWhatsapp: boolean };
export type ConsentResult = { ok: true } | { ok: false; reason: "NO_EMAIL" | "NO_PHONE" | "NO_CONSENT_EMAIL" | "NO_CONSENT_WHATSAPP" };

/**
 * GDPR / UWG §7 rules:
 * - Email: replies about an enquiry, quote or purchase are allowed; advertising (marketing) needs email consent.
 * - WhatsApp: always needs explicit WhatsApp consent (the phone number is shared with the messenger provider).
 */
export function checkConsent(channel: MessageChannel, marketing: boolean, r: Recipient): ConsentResult {
  if (channel === "EMAIL") {
    if (!r.email) return { ok: false, reason: "NO_EMAIL" };
    if (marketing && !r.consentEmail) return { ok: false, reason: "NO_CONSENT_EMAIL" };
    return { ok: true };
  }
  if (!normalizePhone(r.phone)) return { ok: false, reason: "NO_PHONE" };
  if (!r.consentWhatsapp) return { ok: false, reason: "NO_CONSENT_WHATSAPP" };
  return { ok: true };
}

/** International digits for wa.me (German numbers default to +49). Returns null if not plausible. */
export function normalizePhone(phone: string | null | undefined) {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    /* already international */
  } else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `49${digits.slice(1)}`;
  else return null;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export function mailtoUrl(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
}

export function whatsappUrl(phoneDigits: string, text: string) {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
}

/** Example values for the template editor preview. */
export function sampleVars(locale: "de" | "en", company: { name: string; street: string; zipCity: string; phone: string; email: string }, userName: string): MessageVars {
  const de = locale === "de";
  return {
    greeting: greeting(locale, { salutation: "MR", firstName: "Max", lastName: "Mustermann" }),
    "customer.firstName": "Max",
    "customer.lastName": "Mustermann",
    "customer.fullName": "Max Mustermann",
    "vehicle.title": "BMW 3er 320d xDrive",
    "vehicle.price": de ? "42.900 €" : "€42,900",
    "vehicle.mileage": de ? "38.500 km" : "38,500 km",
    "vehicle.firstRegistration": "03/2022",
    "testDrive.date": de ? "Donnerstag, 03.12.2026" : "Thursday, 03/12/2026",
    "testDrive.time": "14:30",
    "deal.number": "AP-2026-0042",
    "deal.total": de ? "41.500 €" : "€41,500",
    "deal.deliveryDate": "15.12.2026",
    "user.name": userName,
    "user.email": "verkauf@autohaus.example",
    "company.name": company.name,
    "company.address": `${company.street}, ${company.zipCity}`,
    "company.phone": company.phone,
    "company.email": company.email,
  };
}

/** Many mail programs truncate mailto links beyond ~2000 characters. */
export const MAILTO_SAFE_LENGTH = 1900;
