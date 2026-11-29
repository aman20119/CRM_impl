"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zOptDate, zOptStr } from "@/lib/action";
import { priceInsight } from "@/lib/ai";
import { assertUser, audit } from "@/lib/auth";
import { FUELS, TAXATIONS, TITLE_LOCATIONS, TRANSMISSIONS, VEHICLE_CONDITIONS, VEHICLE_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";

const currentYear = new Date().getFullYear();

const vehicleSchema = z.object({
  condition: z.enum(VEHICLE_CONDITIONS),
  make: z.string().min(1).max(60),
  model: z.string().min(1).max(60),
  variant: zOptStr(120),
  vin: z.string().trim().toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/, "VIN must be 17 characters (no I, O, Q)"),
  hsn: z.string().regex(/^\d{4}$/).optional().transform((v) => v ?? null),
  tsn: z.string().regex(/^[A-Z0-9]{3}$/i).optional().transform((v) => v?.toUpperCase() ?? null),
  year: z.coerce.number().int().min(1950).max(currentYear + 1),
  firstRegistration: zOptDate,
  mileageKm: z.coerce.number().int().min(0).max(2_000_000),
  fuel: z.enum(FUELS),
  transmission: z.enum(TRANSMISSIONS),
  powerKw: z.coerce.number().int().min(1).max(2000).optional().transform((v) => v ?? null),
  color: zOptStr(60),
  bodyType: zOptStr(60),
  previousOwners: z.coerce.number().int().min(0).max(20).default(0),
  nextInspection: zOptDate,
  purchasePrice: z.coerce.number().min(0).max(10_000_000),
  listPrice: z.coerce.number().min(0).max(10_000_000),
  taxation: z.enum(TAXATIONS),
  status: z.enum(VEHICLE_STATUSES),
  titleLocation: z.enum(TITLE_LOCATIONS),
  imageUrl: z.url({ protocol: /^https$/ }).max(500).optional().transform((v) => v ?? null),
  features: zOptStr(2000),
});

const id = z.string().min(1).max(40);

function revalidateVehicles(vehicleId?: string) {
  revalidatePath("/vehicles");
  revalidatePath("/dashboard");
  if (vehicleId) revalidatePath(`/vehicles/${vehicleId}`);
}

export async function saveVehicle(vehicleId: string | null, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const data = vehicleSchema.parse(formToObject(fd));
    // §25a margin scheme only applies to used vehicles
    if (data.condition === "NEW") data.taxation = "REGULAR";
    if (vehicleId) {
      await db.vehicle.update({ where: { id: id.parse(vehicleId) }, data });
      await audit(user.id, "UPDATE", "Vehicle", vehicleId);
      revalidateVehicles(vehicleId);
      return vehicleId;
    }
    const v = await db.vehicle.create({ data });
    await audit(user.id, "CREATE", "Vehicle", v.id);
    revalidateVehicles();
    return v.id;
  });
}

export async function deleteVehicle(vehicleId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    if ((await db.deal.count({ where: { vehicleId: id.parse(vehicleId) } })) > 0) throw new Error("FORBIDDEN");
    await db.vehicle.delete({ where: { id: vehicleId } });
    await audit(user.id, "DELETE", "Vehicle", vehicleId);
    revalidateVehicles();
  });
}

export async function applySuggestedPrice(vehicleId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    const pool = await db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED"] } } });
    const vehicle = pool.find((v) => v.id === id.parse(vehicleId)) ?? (await db.vehicle.findUnique({ where: { id: vehicleId } }));
    if (!vehicle) throw new Error("NOT_FOUND");
    const { suggestedPrice } = priceInsight(vehicle, pool);
    await db.vehicle.update({ where: { id: vehicleId }, data: { listPrice: suggestedPrice } });
    await db.activity.create({ data: { type: "SYSTEM", subject: `AI price applied: ${vehicle.listPrice} → ${suggestedPrice} €`, vehicleId, userId: user.id } });
    await audit(user.id, "AI_PRICE", "Vehicle", vehicleId);
    revalidateVehicles(vehicleId);
    return suggestedPrice;
  });
}
