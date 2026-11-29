import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { daysFromNow } from "@/lib/utils";
import { TestDrivesView } from "./test-drives-view";

export const metadata: Metadata = { title: "Test drives" };

export default async function TestDrivesPage({ searchParams }: { searchParams: Promise<{ new?: string; lead?: string; vehicle?: string }> }) {
  const user = await requireUser();
  const since = daysFromNow(-30);
  const [sp, drives, vehicles, leads, customers, users] = await Promise.all([
    searchParams,
    db.testDrive.findMany({
      where: { scheduledAt: { gte: since } },
      orderBy: { scheduledAt: "asc" },
      include: {
        vehicle: { select: { id: true, make: true, model: true, variant: true } },
        lead: { select: { id: true, firstName: true, lastName: true, phone: true } },
        customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
        salesperson: { select: { name: true } },
      },
    }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED"] } }, orderBy: { make: "asc" }, select: { id: true, make: true, model: true, variant: true } }),
    db.lead.findMany({ where: { status: { notIn: ["WON", "LOST"] } }, orderBy: { score: "desc" }, select: { id: true, firstName: true, lastName: true } }),
    db.customer.findMany({ orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);

  return (
    <TestDrivesView
      canEdit={user.role !== "ACCOUNTING"}
      canDelete={user.role === "OWNER" || user.role === "MANAGER"}
      initial={{ open: sp.new === "1", lead: sp.lead ?? null, vehicle: sp.vehicle ?? null }}
      drives={drives.map((d) => {
        const person = d.customer ?? d.lead;
        return {
          id: d.id,
          at: d.scheduledAt.toISOString(),
          durationMin: d.durationMin,
          status: d.status,
          licenseChecked: d.licenseChecked,
          consentSigned: d.consentSigned,
          rating: d.rating,
          feedback: d.feedback,
          vehicle: { id: d.vehicle.id, title: `${d.vehicle.make} ${d.vehicle.model} ${d.vehicle.variant ?? ""}`.trim(), make: d.vehicle.make, model: d.vehicle.model },
          person: person ? `${person.firstName} ${person.lastName}` : "—",
          personHref: d.customer ? `/customers/${d.customer.id}` : d.lead ? `/leads/${d.lead.id}` : null,
          phone: person?.phone ?? null,
          salesperson: d.salesperson?.name ?? null,
        };
      })}
      vehicles={vehicles.map((v) => ({ value: v.id, label: `${v.make} ${v.model} ${v.variant ?? ""}`.trim() }))}
      people={[
        ...leads.map((l) => ({ value: `lead:${l.id}`, label: `Lead · ${l.firstName} ${l.lastName}` })),
        ...customers.map((c) => ({ value: `customer:${c.id}`, label: `${c.firstName} ${c.lastName}` })),
      ]}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
