import type { Metadata } from "next";
import { nextBestAction } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LeadsView } from "./leads-view";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  await requireUser();
  const [{ new: openNew }, leads, vehicles, users] = await Promise.all([
    searchParams,
    db.lead.findMany({
      orderBy: { score: "desc" },
      include: {
        vehicle: { select: { make: true, model: true, variant: true, listPrice: true } },
        assignedTo: { select: { name: true } },
        _count: { select: { activities: true, testDrives: true } },
      },
    }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT"] } }, orderBy: { make: "asc" }, select: { id: true, make: true, model: true, variant: true } }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);

  return (
    <LeadsView
      openNew={openNew === "1"}
      leads={leads.map((l) => ({
        id: l.id,
        name: `${l.firstName} ${l.lastName}`,
        email: l.email,
        phone: l.phone,
        source: l.source,
        status: l.status,
        score: l.score,
        budget: l.budget,
        vehicle: l.vehicle ? `${l.vehicle.make} ${l.vehicle.model}` : null,
        assignedTo: l.assignedTo?.name ?? null,
        nextFollowUp: l.nextFollowUp?.toISOString() ?? null,
        action: nextBestAction({ ...l, activityCount: l._count.activities, testDriveCount: l._count.testDrives }),
        createdAt: l.createdAt.toISOString(),
      }))}
      vehicles={vehicles.map((v) => ({ value: v.id, label: `${v.make} ${v.model} ${v.variant ?? ""}`.trim() }))}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
