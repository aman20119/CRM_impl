"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zOptDate, zOptStr } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { scheduleCalendarSync } from "@/lib/calendar/sync";
import { DEAL_STAGES, FINANCING } from "@/lib/constants";
import { db } from "@/lib/db";

const money = z.coerce.number().min(0).max(10_000_000);

const dealSchema = z.object({
  customerId: z.string().min(1).max(40),
  vehicleId: z.string().min(1).max(40),
  price: money,
  discount: money.default(0),
  tradeInValue: money.default(0),
  financing: z.enum(FINANCING),
  deliveryDate: zOptDate,
  notes: zOptStr(4000),
  salespersonId: zOptStr(40),
});

const id = z.string().min(1).max(40);
const ACTIVE_STAGES = ["CONTRACT", "WON", "DELIVERED"];

function revalidateDeals(dealId?: string) {
  revalidatePath("/deals");
  revalidatePath("/vehicles");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  if (dealId) revalidatePath(`/deals/${dealId}`);
  scheduleCalendarSync();
}

async function nextDealNumber() {
  const prefix = `AP-${new Date().getFullYear()}-`;
  const last = await db.deal.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  const n = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
  return prefix + String(n).padStart(4, "0");
}

const vehicleUnavailable = () => new z.ZodError([{ code: "custom", path: ["vehicleId"], message: "VEHICLE_UNAVAILABLE", input: null }]);

export async function createDeal(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const data = dealSchema.parse(formToObject(fd));
    if (data.discount > data.price) throw new z.ZodError([{ code: "custom", path: ["discount"], message: "Discount exceeds price", input: data.discount }]);
    const vehicle = await db.vehicle.findUnique({ where: { id: data.vehicleId }, select: { taxation: true, status: true } });
    if (!vehicle) throw new Error("NOT_FOUND");
    const blocking = await db.deal.count({ where: { vehicleId: data.vehicleId, stage: { in: ACTIVE_STAGES } } });
    if (vehicle.status === "SOLD" || blocking > 0) throw vehicleUnavailable();

    const deal = await db.deal.create({
      data: { ...data, number: await nextDealNumber(), taxation: vehicle.taxation, salespersonId: data.salespersonId ?? user.id },
    });
    await db.activity.create({ data: { type: "SYSTEM", subject: `Deal ${deal.number} created`, dealId: deal.id, customerId: deal.customerId, userId: user.id } });
    await audit(user.id, "CREATE", "Deal", deal.id);
    revalidateDeals();
    revalidatePath(`/customers/${deal.customerId}`);
    return deal.id;
  });
}

export async function updateDeal(dealId: string, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const data = dealSchema.omit({ customerId: true, vehicleId: true }).parse(formToObject(fd));
    const existing = await db.deal.findUnique({ where: { id: id.parse(dealId) }, select: { stage: true } });
    if (!existing) throw new Error("NOT_FOUND");
    // Contracts that are won/delivered are locked for sales staff (GoBD-friendly audit trail)
    if ((existing.stage === "WON" || existing.stage === "DELIVERED") && user.role === "SALES") throw new Error("FORBIDDEN");
    await db.deal.update({ where: { id: dealId }, data });
    await audit(user.id, "UPDATE", "Deal", dealId);
    revalidateDeals(dealId);
  });
}

export async function updateDealStage(dealId: string, stage: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const s = z.enum(DEAL_STAGES).parse(stage);
    const deal = await db.deal.findUnique({ where: { id: id.parse(dealId) } });
    if (!deal) throw new Error("NOT_FOUND");
    if ((deal.stage === "WON" || deal.stage === "DELIVERED") && user.role === "SALES") throw new Error("FORBIDDEN");

    if (ACTIVE_STAGES.includes(s)) {
      const conflict = await db.deal.count({ where: { vehicleId: deal.vehicleId, id: { not: deal.id }, stage: { in: ACTIVE_STAGES } } });
      if (conflict > 0) throw vehicleUnavailable();
    }

    await db.$transaction(async (tx) => {
      await tx.deal.update({
        where: { id: deal.id },
        data: { stage: s, ...(s === "DELIVERED" && !deal.deliveryDate ? { deliveryDate: new Date() } : {}) },
      });

      // Automations
      if (s === "CONTRACT") await tx.vehicle.update({ where: { id: deal.vehicleId }, data: { status: "RESERVED" } });
      if (s === "WON") await tx.vehicle.update({ where: { id: deal.vehicleId }, data: { status: "SOLD" } });
      if (s === "DELIVERED") await tx.vehicle.update({ where: { id: deal.vehicleId }, data: { status: "SOLD", titleLocation: "CUSTOMER" } });
      if ((s === "LOST" || s === "QUOTE" || s === "NEGOTIATION") && ACTIVE_STAGES.includes(deal.stage)) {
        await tx.vehicle.update({ where: { id: deal.vehicleId }, data: { status: "IN_STOCK" } });
      }
      if (s === "WON" || s === "DELIVERED") {
        await tx.lead.updateMany({ where: { customerId: deal.customerId, status: { notIn: ["WON", "LOST"] } }, data: { status: "WON" } });
      }
      await tx.activity.create({ data: { type: "SYSTEM", subject: `Deal ${deal.number}: ${deal.stage} → ${s}`, dealId: deal.id, customerId: deal.customerId, userId: user.id } });
    });

    await audit(user.id, `STAGE_${s}`, "Deal", deal.id);
    revalidateDeals(deal.id);
    revalidatePath(`/vehicles/${deal.vehicleId}`);
    revalidatePath(`/customers/${deal.customerId}`);
    revalidatePath("/leads");
  });
}

export async function deleteDeal(dealId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const deal = await db.deal.findUnique({ where: { id: id.parse(dealId) }, select: { stage: true } });
    if (!deal) throw new Error("NOT_FOUND");
    // Signed contracts must be retained (GoBD) – only quotes or lost deals can be deleted
    if (!["QUOTE", "NEGOTIATION", "LOST"].includes(deal.stage)) throw new Error("FORBIDDEN");
    await db.deal.delete({ where: { id: dealId } });
    await audit(user.id, "DELETE", "Deal", dealId);
    revalidateDeals();
  });
}
