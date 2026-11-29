import "server-only";
import { z } from "zod";
import type { CurrentUser } from "@/lib/auth";
import { COMPANY } from "@/lib/company";
import { db } from "@/lib/db";
import { formatEUR, formatNumber } from "@/lib/utils";
import { greeting, type MessageVars, type Recipient, type TemplateCategory } from "./core";

export const messageTargetSchema = z.object({
  type: z.enum(["lead", "customer", "deal", "testDrive"]),
  id: z.string().min(1).max(40),
});
export type MessageTarget = z.infer<typeof messageTargetSchema>;

export type ComposerContext = {
  recipient: Recipient & { name: string; kind: "lead" | "customer"; href: string };
  vars: { de: MessageVars; en: MessageVars };
  links: { leadId: string | null; customerId: string | null; dealId: string | null; vehicleId: string | null };
  suggestedCategory: TemplateCategory;
};

type Person = { id: string; firstName: string; lastName: string; salutation?: string | null; email: string | null; phone: string | null; consentEmail: boolean; consentWhatsapp: boolean };
type VehicleLite = { id: string; make: string; model: string; variant: string | null; listPrice: number; mileageKm: number; firstRegistration: Date | null };
type DriveLite = { scheduledAt: Date };
type DealLite = { id: string; number: string; price: number; discount: number; deliveryDate: Date | null };

const vehicleSelect = { id: true, make: true, model: true, variant: true, listPrice: true, mileageKm: true, firstRegistration: true } as const;
const TZ = "Europe/Berlin";

function buildVars(locale: "de" | "en", user: CurrentUser, p: Person, v: VehicleLite | null, drive: DriveLite | null, deal: DealLite | null): MessageVars {
  const tag = locale === "en" ? "en-GB" : "de-DE";
  const date = (d: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, { timeZone: TZ, ...opts }).format(d);
  return {
    greeting: greeting(locale, p),
    "customer.firstName": p.firstName,
    "customer.lastName": p.lastName,
    "customer.fullName": `${p.firstName} ${p.lastName}`,
    ...(v && {
      "vehicle.title": `${v.make} ${v.model}${v.variant ? ` ${v.variant}` : ""}`,
      "vehicle.price": formatEUR(v.listPrice, locale),
      "vehicle.mileage": `${formatNumber(v.mileageKm, locale)} km`,
      ...(v.firstRegistration && { "vehicle.firstRegistration": date(v.firstRegistration, { month: "2-digit", year: "numeric" }) }),
    }),
    ...(drive && {
      "testDrive.date": date(drive.scheduledAt, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }),
      "testDrive.time": date(drive.scheduledAt, { hour: "2-digit", minute: "2-digit" }),
    }),
    ...(deal && {
      "deal.number": deal.number,
      "deal.total": formatEUR(Math.max(0, deal.price - deal.discount), locale),
      ...(deal.deliveryDate && { "deal.deliveryDate": date(deal.deliveryDate, { day: "2-digit", month: "2-digit", year: "numeric" }) }),
    }),
    "user.name": user.name,
    "user.email": user.email,
    "company.name": COMPANY.name,
    "company.address": `${COMPANY.street}, ${COMPANY.zipCity}`,
    "company.phone": COMPANY.phone,
    "company.email": COMPANY.email,
  };
}

const nextDrive = (where: { leadId?: string; customerId?: string }) =>
  db.testDrive.findFirst({ where: { ...where, status: "SCHEDULED", scheduledAt: { gte: new Date() } }, orderBy: { scheduledAt: "asc" }, include: { vehicle: { select: vehicleSelect } } });

/** Loads everything a message about this record may reference. Throws NOT_FOUND. */
export async function loadComposerContext(user: CurrentUser, target: MessageTarget): Promise<ComposerContext> {
  let person: Person | null = null;
  let kind: "lead" | "customer" = "customer";
  let vehicle: VehicleLite | null = null;
  let drive: DriveLite | null = null;
  let deal: DealLite | null = null;
  let leadId: string | null = null;
  let customerId: string | null = null;
  let suggested: TemplateCategory = "GENERAL";

  if (target.type === "lead") {
    const lead = await db.lead.findUnique({ where: { id: target.id }, include: { vehicle: { select: vehicleSelect }, customer: { select: { consentEmail: true, consentWhatsapp: true, salutation: true } } } });
    if (!lead) throw new Error("NOT_FOUND");
    kind = "lead";
    leadId = lead.id;
    customerId = lead.customerId;
    // Consent given on either the lead or the linked customer record counts.
    person = { ...lead, salutation: lead.customer?.salutation ?? null, consentEmail: lead.consentEmail || !!lead.customer?.consentEmail, consentWhatsapp: lead.consentWhatsapp || !!lead.customer?.consentWhatsapp };
    const d = await nextDrive({ leadId: lead.id });
    drive = d;
    vehicle = lead.vehicle ?? d?.vehicle ?? null;
    suggested = d ? "TEST_DRIVE" : lead.status === "NEW" || lead.status === "CONTACTED" ? "ENQUIRY_REPLY" : "FOLLOW_UP";
  } else if (target.type === "customer") {
    const c = await db.customer.findUnique({ where: { id: target.id } });
    if (!c) throw new Error("NOT_FOUND");
    person = c;
    customerId = c.id;
    const [d, openDeal] = await Promise.all([
      nextDrive({ customerId: c.id }),
      db.deal.findFirst({ where: { customerId: c.id, stage: { not: "LOST" } }, orderBy: { updatedAt: "desc" }, include: { vehicle: { select: vehicleSelect } } }),
    ]);
    drive = d;
    deal = openDeal;
    vehicle = openDeal?.vehicle ?? d?.vehicle ?? null;
    suggested = openDeal ? (openDeal.stage === "WON" ? "HANDOVER" : "QUOTE") : d ? "TEST_DRIVE" : "GENERAL";
  } else if (target.type === "deal") {
    const dl = await db.deal.findUnique({ where: { id: target.id }, include: { customer: true, vehicle: { select: vehicleSelect } } });
    if (!dl) throw new Error("NOT_FOUND");
    person = dl.customer;
    customerId = dl.customerId;
    deal = dl;
    vehicle = dl.vehicle;
    drive = await nextDrive({ customerId: dl.customerId });
    suggested = dl.stage === "DELIVERED" ? "FOLLOW_UP" : dl.stage === "WON" || dl.stage === "CONTRACT" ? "HANDOVER" : "QUOTE";
  } else {
    const td = await db.testDrive.findUnique({ where: { id: target.id }, include: { vehicle: { select: vehicleSelect }, lead: true, customer: true } });
    if (!td) throw new Error("NOT_FOUND");
    if (td.customer) person = td.customer;
    else if (td.lead) { person = td.lead; kind = "lead"; }
    if (!person) throw new Error("NOT_FOUND");
    leadId = td.leadId;
    customerId = td.customerId;
    vehicle = td.vehicle;
    drive = td;
    suggested = td.status === "COMPLETED" ? "FOLLOW_UP" : "TEST_DRIVE";
  }

  return {
    recipient: {
      name: `${person.firstName} ${person.lastName}`,
      kind,
      href: kind === "lead" ? `/leads/${leadId}` : `/customers/${customerId}`,
      email: person.email,
      phone: person.phone,
      consentEmail: person.consentEmail,
      consentWhatsapp: person.consentWhatsapp,
    },
    vars: { de: buildVars("de", user, person, vehicle, drive, deal), en: buildVars("en", user, person, vehicle, drive, deal) },
    links: { leadId, customerId, dealId: deal?.id ?? null, vehicleId: vehicle?.id ?? null },
    suggestedCategory: suggested,
  };
}
