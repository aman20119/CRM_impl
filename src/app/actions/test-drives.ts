"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction, zBool, zOptStr } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { scheduleCalendarSync } from "@/lib/calendar/sync";
import { TEST_DRIVE_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import { refreshLeadScore } from "@/lib/lead-score";

const createSchema = z.object({
  vehicleId: z.string().min(1).max(40),
  person: z.string().regex(/^(lead|customer):[\w-]{1,40}$/),
  scheduledAt: z.coerce.date(),
  durationMin: z.coerce.number().int().min(15).max(240),
  salespersonId: zOptStr(40),
  licenseChecked: zBool,
  consentSigned: zBool,
});

const completeSchema = z.object({
  status: z.enum(TEST_DRIVE_STATUSES),
  rating: z.coerce.number().int().min(1).max(5).optional().transform((v) => v ?? null),
  feedback: zOptStr(2000),
  licenseChecked: zBool,
  consentSigned: zBool,
});

function revalidateDrives() {
  revalidatePath("/test-drives");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  scheduleCalendarSync();
}

/** Smart scheduling: prevent double-booking the same demo car. */
async function assertVehicleFree(vehicleId: string, start: Date, durationMin: number, excludeId?: string) {
  const end = new Date(start.getTime() + durationMin * 60_000);
  const sameDay = await db.testDrive.findMany({
    where: { vehicleId, status: "SCHEDULED", scheduledAt: { gte: new Date(start.getTime() - 4 * 3_600_000), lt: end }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { scheduledAt: true, durationMin: true },
  });
  if (sameDay.some((d) => d.scheduledAt < end && new Date(d.scheduledAt.getTime() + d.durationMin * 60_000) > start)) {
    throw new z.ZodError([{ code: "custom", path: ["scheduledAt"], message: "CONFLICT", input: start }]);
  }
}

export async function createTestDrive(fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const data = createSchema.parse(formToObject(fd));
    const [kind, personId] = data.person.split(":") as ["lead" | "customer", string];
    const start = data.scheduledAt;
    await assertVehicleFree(data.vehicleId, start, data.durationMin);

    const drive = await db.testDrive.create({
      data: {
        vehicleId: data.vehicleId,
        scheduledAt: start,
        durationMin: data.durationMin,
        licenseChecked: data.licenseChecked,
        consentSigned: data.consentSigned,
        salespersonId: data.salespersonId ?? user.id,
        leadId: kind === "lead" ? personId : null,
        customerId: kind === "customer" ? personId : null,
      },
    });

    if (kind === "lead") {
      const lead = await db.lead.findUnique({ where: { id: personId }, select: { status: true } });
      if (lead && (lead.status === "NEW" || lead.status === "CONTACTED")) {
        await db.lead.update({ where: { id: personId }, data: { status: "TEST_DRIVE" } });
        await db.activity.create({ data: { type: "SYSTEM", subject: "Automation: status → TEST_DRIVE", leadId: personId, userId: user.id } });
      }
      await refreshLeadScore(personId);
      revalidatePath(`/leads/${personId}`);
      revalidatePath("/leads");
    }
    await audit(user.id, "CREATE", "TestDrive", drive.id);
    revalidateDrives();
  });
}

export async function updateTestDrive(driveId: string, fd: FormData) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const data = completeSchema.parse(formToObject(fd));
    if (data.status === "COMPLETED" && (!data.licenseChecked || !data.consentSigned)) {
      throw new z.ZodError([{ code: "custom", path: ["licenseChecked"], message: "LICENSE_AND_WAIVER_REQUIRED", input: false }]);
    }
    const drive = await db.testDrive.update({ where: { id: z.string().min(1).max(40).parse(driveId) }, data });
    if (drive.leadId) await refreshLeadScore(drive.leadId);
    await audit(user.id, "UPDATE", "TestDrive", driveId);
    revalidateDrives();
  });
}

/** Calendar drag & drop: move a scheduled test drive to a new start time. */
export async function rescheduleTestDrive(driveId: string, isoStart: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER", "SALES"]);
    const drive = await db.testDrive.findUnique({ where: { id: z.string().min(1).max(40).parse(driveId) } });
    if (!drive) throw new Error("NOT_FOUND");
    if (drive.status !== "SCHEDULED") throw new Error("FORBIDDEN");
    const start = z.coerce.date().parse(isoStart);
    await assertVehicleFree(drive.vehicleId, start, drive.durationMin, drive.id);
    await db.testDrive.update({ where: { id: drive.id }, data: { scheduledAt: start } });
    await audit(user.id, "UPDATE", "TestDrive", drive.id);
    revalidateDrives();
  });
}

export async function deleteTestDrive(driveId: string) {
  return safeAction(async () => {
    const user = await assertUser(["OWNER", "MANAGER"]);
    await db.testDrive.delete({ where: { id: z.string().min(1).max(40).parse(driveId) } });
    await audit(user.id, "DELETE", "TestDrive", driveId);
    revalidateDrives();
  });
}
