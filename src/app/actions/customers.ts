"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zBool, zOptStr } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { CUSTOMER_TYPES } from "@/lib/constants";
import { db } from "@/lib/db";

const customerSchema = z.object({
  type: z.enum(CUSTOMER_TYPES),
  salutation: z.enum(["MR", "MS", "DIVERSE"]).optional().transform((v) => v ?? null),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  company: zOptStr(160),
  vatId: z.string().regex(/^[A-Z]{2}[A-Z0-9]{2,13}$/).optional().transform((v) => v ?? null),
  email: z.email().max(200).optional().transform((v) => v ?? null),
  phone: zOptStr(40),
  street: zOptStr(160),
  zip: zOptStr(10),
  city: zOptStr(100),
  country: z.string().length(2).default("DE"),
  notes: zOptStr(4000),
  ownerId: zOptStr(40),
  consentEmail: zBool,
  consentPhone: zBool,
  consentWhatsapp: zBool,
});

const id = z.string().min(1).max(40);

export async function saveCustomer(customerId: string | null, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser();
    const data = customerSchema.parse(formToObject(fd));
    const anyConsent = data.consentEmail || data.consentPhone || data.consentWhatsapp;
    if (customerId) {
      const existing = await db.customer.findUnique({ where: { id: id.parse(customerId) }, select: { consentAt: true } });
      if (!existing) throw new Error("NOT_FOUND");
      await db.customer.update({ where: { id: customerId }, data: { ...data, consentAt: anyConsent ? (existing.consentAt ?? new Date()) : null } });
      await audit(user.id, "UPDATE", "Customer", customerId);
      revalidatePath(`/customers/${customerId}`);
      revalidatePath("/customers");
      return customerId;
    }
    const c = await db.customer.create({ data: { ...data, ownerId: data.ownerId ?? user.id, consentAt: anyConsent ? new Date() : null } });
    await audit(user.id, "CREATE", "Customer", c.id);
    revalidatePath("/customers");
    return c.id;
  });
}

export async function deleteCustomer(customerId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const deals = await db.deal.count({ where: { customerId: id.parse(customerId) } });
    if (deals > 0) throw new Error("FORBIDDEN");
    await db.customer.delete({ where: { id: customerId } });
    await audit(user.id, "DELETE", "Customer", customerId);
    revalidatePath("/customers");
  });
}
