"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zBool, zOptDate, zOptNum, zOptStr } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { ACTIVITY_TYPES, LEAD_SOURCES, LEAD_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import { refreshLeadScore } from "@/lib/lead-score";

const leadSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.email().max(200).optional().transform((v) => v ?? null),
  phone: zOptStr(40),
  source: z.enum(LEAD_SOURCES),
  status: z.enum(LEAD_STATUSES).default("NEW"),
  interest: zOptStr(2000),
  budget: zOptNum,
  vehicleId: zOptStr(40),
  assignedToId: zOptStr(40),
  nextFollowUp: zOptDate,
  lostReason: zOptStr(300),
  consentEmail: zBool,
  consentWhatsapp: zBool,
});

/** Keeps the first consent timestamp; clears it when all consents are withdrawn. */
async function withConsentAt<T extends { consentEmail: boolean; consentWhatsapp: boolean }>(data: T, leadId?: string) {
  if (!data.consentEmail && !data.consentWhatsapp) return { ...data, consentAt: null };
  const existing = leadId ? await db.lead.findUnique({ where: { id: leadId }, select: { consentAt: true } }) : null;
  return { ...data, consentAt: existing?.consentAt ?? new Date() };
}

const id = z.string().min(1).max(40);

function revalidateLeads(leadId?: string) {
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  if (leadId) revalidatePath(`/leads/${leadId}`);
}

export async function createLead(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser();
    const data = await withConsentAt(leadSchema.parse(formToObject(fd)));
    const lead = await db.lead.create({ data: { ...data, assignedToId: data.assignedToId ?? user.id } });
    await db.activity.create({ data: { type: "SYSTEM", subject: "Lead created", leadId: lead.id, userId: user.id } });
    await refreshLeadScore(lead.id);
    await audit(user.id, "CREATE", "Lead", lead.id);
    revalidateLeads();
    return lead.id;
  });
}

export async function updateLead(leadId: string, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser();
    const data = await withConsentAt(leadSchema.parse(formToObject(fd)), id.parse(leadId));
    await db.lead.update({ where: { id: leadId }, data });
    await refreshLeadScore(leadId);
    await audit(user.id, "UPDATE", "Lead", leadId);
    revalidateLeads(leadId);
  });
}

export async function updateLeadStatus(leadId: string, status: string) {
  return safeAction(async () => {
    const user = await assertUser();
    const s = z.enum(LEAD_STATUSES).parse(status);
    const lead = await db.lead.update({ where: { id: id.parse(leadId) }, data: { status: s } });
    await db.activity.create({ data: { type: "SYSTEM", subject: `Status → ${s}`, leadId: lead.id, userId: user.id } });
    await refreshLeadScore(leadId);
    revalidateLeads(leadId);
  });
}

export async function deleteLead(leadId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    await db.lead.delete({ where: { id: id.parse(leadId) } });
    await audit(user.id, "DELETE", "Lead", leadId);
    revalidateLeads();
  });
}

export async function convertLead(leadId: string) {
  return safeAction(async () => {
    const user = await assertUser();
    const lead = await db.lead.findUnique({ where: { id: id.parse(leadId) } });
    if (!lead) throw new Error("NOT_FOUND");
    if (lead.customerId) return lead.customerId;
    const customer = await db.customer.create({
      data: {
        firstName: lead.firstName, lastName: lead.lastName, email: lead.email, phone: lead.phone, ownerId: lead.assignedToId ?? user.id,
        consentEmail: lead.consentEmail, consentWhatsapp: lead.consentWhatsapp, consentAt: lead.consentAt,
      },
    });
    await db.lead.update({ where: { id: lead.id }, data: { customerId: customer.id } });
    await db.activity.create({ data: { type: "SYSTEM", subject: "Converted to customer", leadId: lead.id, customerId: customer.id, userId: user.id } });
    await audit(user.id, "CONVERT", "Lead", lead.id);
    revalidateLeads(lead.id);
    revalidatePath("/customers");
    return customer.id;
  });
}

const activitySchema = z.object({
  type: z.enum(ACTIVITY_TYPES).exclude(["SYSTEM"]),
  subject: z.string().min(1).max(200),
  body: zOptStr(4000),
  leadId: zOptStr(40),
  customerId: zOptStr(40),
  dealId: zOptStr(40),
  vehicleId: zOptStr(40),
});

export async function addActivity(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser();
    const data = activitySchema.parse(formToObject(fd));
    await db.activity.create({ data: { ...data, userId: user.id } });
    if (data.leadId) {
      await db.lead.update({ where: { id: data.leadId }, data: { updatedAt: new Date() } });
      await refreshLeadScore(data.leadId);
      revalidateLeads(data.leadId);
    }
    if (data.customerId) revalidatePath(`/customers/${data.customerId}`);
    if (data.dealId) revalidatePath(`/deals/${data.dealId}`);
  });
}
