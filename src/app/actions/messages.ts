"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zBool, zOptStr } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshLeadScore } from "@/lib/lead-score";
import { loadComposerContext, messageTargetSchema } from "@/lib/messaging/context";
import { checkConsent, MESSAGE_CHANNELS, TEMPLATE_CATEGORIES } from "@/lib/messaging/core";
import { DEFAULT_TEMPLATES } from "@/lib/messaging/defaults";

const zId = z.string().min(1).max(40);
const templateFields = { id: true, name: true, channel: true, category: true, locale: true, subject: true, body: true, marketing: true } as const;

export async function loadComposer(target: { type: string; id: string }) {
  return safeAction(async () => {
    const user = await assertUser();
    const context = await loadComposerContext(user, messageTargetSchema.parse(target));
    const templates = await db.messageTemplate.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: templateFields });
    return { context, templates };
  });
}

const sendSchema = z.object({
  target: messageTargetSchema,
  channel: z.enum(MESSAGE_CHANNELS),
  templateId: zId.nullable(),
  subject: z.string().max(300),
  body: z.string().min(1).max(10_000),
});

/** Records a message that the user is sending from their own mail program / WhatsApp, after re-checking consent. */
export async function logMessage(input: z.input<typeof sendSchema>) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const data = sendSchema.parse(input);
    const ctx = await loadComposerContext(user, data.target);
    const template = data.templateId ? await db.messageTemplate.findUnique({ where: { id: data.templateId }, select: { name: true, marketing: true } }) : null;
    const consent = checkConsent(data.channel, !!template?.marketing, ctx.recipient);
    if (!consent.ok) throw new z.ZodError([{ code: "custom", path: ["channel"], message: consent.reason, input: data.channel }]);

    const subject = (data.channel === "EMAIL" ? data.subject || template?.name || "E-Mail" : `WhatsApp${template ? ` · ${template.name}` : ""}`).slice(0, 200);
    await db.activity.create({
      data: { type: data.channel, subject, body: data.body.slice(0, 4000), userId: user.id, ...ctx.links },
    });

    // Automation: first outbound message moves a new lead to "Contacted".
    if (ctx.links.leadId) {
      const lead = await db.lead.findUnique({ where: { id: ctx.links.leadId }, select: { status: true } });
      if (lead?.status === "NEW") {
        await db.lead.update({ where: { id: ctx.links.leadId }, data: { status: "CONTACTED" } });
        await db.activity.create({ data: { type: "SYSTEM", subject: "Automation: status → CONTACTED", leadId: ctx.links.leadId, userId: user.id } });
      }
      await refreshLeadScore(ctx.links.leadId);
      revalidatePath(`/leads/${ctx.links.leadId}`);
      revalidatePath("/leads");
    }
    if (ctx.links.customerId) revalidatePath(`/customers/${ctx.links.customerId}`);
    if (ctx.links.dealId) revalidatePath(`/deals/${ctx.links.dealId}`);
    revalidatePath("/dashboard");
    await audit(user.id, `SEND_${data.channel}`, data.target.type, data.target.id);
  });
}

const templateSchema = z
  .object({
    name: z.string().min(1).max(120),
    channel: z.enum(MESSAGE_CHANNELS),
    category: z.enum(TEMPLATE_CATEGORIES),
    locale: z.enum(["de", "en"]),
    subject: zOptStr(300),
    body: z.string().min(1).max(4000),
    marketing: zBool,
    active: zBool,
  })
  .transform((d) => ({ ...d, subject: d.channel === "EMAIL" ? d.subject : null, marketing: d.marketing || d.category === "MARKETING" }))
  .refine((d) => d.channel !== "EMAIL" || !!d.subject, { path: ["subject"], message: "SUBJECT_REQUIRED" });

function revalidateTemplates() {
  revalidatePath("/templates");
}

export async function createTemplate(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const tpl = await db.messageTemplate.create({ data: templateSchema.parse(formToObject(fd)) });
    await audit(user.id, "CREATE", "MessageTemplate", tpl.id);
    revalidateTemplates();
  });
}

export async function updateTemplate(templateId: string, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    await db.messageTemplate.update({ where: { id: zId.parse(templateId) }, data: templateSchema.parse(formToObject(fd)) });
    await audit(user.id, "UPDATE", "MessageTemplate", templateId);
    revalidateTemplates();
  });
}

export async function deleteTemplate(templateId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    await db.messageTemplate.delete({ where: { id: zId.parse(templateId) } });
    await audit(user.id, "DELETE", "MessageTemplate", templateId);
    revalidateTemplates();
  });
}

/** Adds any shipped default template that is missing (by key). Edited defaults are left untouched. */
export async function restoreDefaultTemplates() {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const existing = new Set((await db.messageTemplate.findMany({ where: { key: { not: null } }, select: { key: true } })).map((t) => t.key));
    const missing = DEFAULT_TEMPLATES.filter((t) => !existing.has(t.key));
    if (missing.length) await db.messageTemplate.createMany({ data: missing });
    await audit(user.id, "RESTORE_DEFAULTS", "MessageTemplate");
    revalidateTemplates();
    return missing.length;
  });
}
