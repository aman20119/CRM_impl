import { notFound } from "next/navigation";
import { nextBestAction, scoreLead } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LeadDetail } from "./lead-detail";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [lead, vehicles, users] = await Promise.all([
    db.lead.findUnique({
      where: { id },
      include: {
        vehicle: true,
        assignedTo: { select: { name: true } },
        customer: { select: { id: true } },
        activities: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
        testDrives: { orderBy: { scheduledAt: "desc" }, include: { vehicle: { select: { make: true, model: true } } } },
      },
    }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT"] } }, orderBy: { make: "asc" }, select: { id: true, make: true, model: true, variant: true } }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);
  if (!lead) notFound();

  const ctx = { ...lead, activityCount: lead.activities.length, testDriveCount: lead.testDrives.length };
  const { score, reasons } = scoreLead(ctx);

  return (
    <LeadDetail
      canDelete={user.role === "OWNER" || user.role === "MANAGER"}
      lead={{
        id: lead.id,
        firstName: lead.firstName,
        lastName: lead.lastName,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        status: lead.status,
        interest: lead.interest,
        consentEmail: lead.consentEmail,
        consentWhatsapp: lead.consentWhatsapp,
        budget: lead.budget,
        vehicleId: lead.vehicleId,
        assignedToId: lead.assignedToId,
        nextFollowUp: lead.nextFollowUp?.toISOString() ?? null,
        lostReason: lead.lostReason,
        createdAt: lead.createdAt.toISOString(),
        assignedTo: lead.assignedTo?.name ?? null,
        customerId: lead.customer?.id ?? null,
        vehicle: lead.vehicle ? { id: lead.vehicle.id, title: `${lead.vehicle.make} ${lead.vehicle.model} ${lead.vehicle.variant ?? ""}`.trim(), listPrice: lead.vehicle.listPrice, imageUrl: lead.vehicle.imageUrl } : null,
      }}
      ai={{ score, reasons, action: nextBestAction(ctx) }}
      activities={lead.activities.map((a) => ({ id: a.id, type: a.type, subject: a.subject, body: a.body, user: a.user?.name ?? null, createdAt: a.createdAt.toISOString() }))}
      testDrives={lead.testDrives.map((d) => ({ id: d.id, at: d.scheduledAt.toISOString(), status: d.status, vehicle: `${d.vehicle.make} ${d.vehicle.model}` }))}
      vehicles={vehicles.map((v) => ({ value: v.id, label: `${v.make} ${v.model} ${v.variant ?? ""}`.trim() }))}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
