import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DealsView } from "./deals-view";

export const metadata: Metadata = { title: "Deals" };

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ new?: string; customer?: string; vehicle?: string }> }) {
  const user = await requireUser();
  const showCost = user.role !== "SALES";
  const [sp, deals, customers, vehicles, users] = await Promise.all([
    searchParams,
    db.deal.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        customer: { select: { firstName: true, lastName: true, company: true } },
        vehicle: { select: { make: true, model: true, variant: true } },
        salesperson: { select: { name: true } },
      },
    }),
    db.customer.findMany({ orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true, company: true } }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT"] } }, orderBy: { make: "asc" } }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);

  return (
    <DealsView
      canEdit={user.role !== "ACCOUNTING"}
      initial={{ open: sp.new === "1", customerId: sp.customer ?? null, vehicleId: sp.vehicle ?? null }}
      deals={deals.map((d) => ({
        id: d.id,
        number: d.number,
        stage: d.stage,
        value: d.price - d.discount,
        financing: d.financing,
        customer: d.customer.company ?? `${d.customer.firstName} ${d.customer.lastName}`,
        vehicle: { make: d.vehicle.make, title: `${d.vehicle.make} ${d.vehicle.model} ${d.vehicle.variant ?? ""}`.trim() },
        salesperson: d.salesperson?.name ?? null,
        updatedAt: d.updatedAt.toISOString(),
      }))}
      customers={customers.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.company ? ` (${c.company})` : ""}` }))}
      vehicles={vehicles.map((v) => ({
        value: v.id,
        label: `${v.make} ${v.model} ${v.variant ?? ""} · ${v.vin.slice(-6)}`,
        listPrice: v.listPrice,
        purchasePrice: showCost ? v.purchasePrice : null,
        taxation: v.taxation,
      }))}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
