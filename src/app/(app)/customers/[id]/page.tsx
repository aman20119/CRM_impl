import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CustomerDetail } from "./customer-detail";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [customer, users] = await Promise.all([
    db.customer.findUnique({
      where: { id },
      include: {
        owner: { select: { name: true } },
        deals: { orderBy: { createdAt: "desc" }, include: { vehicle: { select: { make: true, model: true, variant: true } } } },
        leads: { select: { id: true, status: true, score: true, createdAt: true } },
        activities: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
      },
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);
  if (!customer) notFound();

  const { owner, deals, leads, activities, createdAt, consentAt, ...form } = customer;
  return (
    <CustomerDetail
      isAdmin={user.role === "OWNER" || user.role === "MANAGER"}
      customer={{ ...form, owner: owner?.name ?? null, consentAt: consentAt?.toISOString() ?? null, createdAt: createdAt.toISOString() }}
      deals={deals.map((d) => ({ id: d.id, number: d.number, stage: d.stage, value: d.price - d.discount, vehicle: `${d.vehicle.make} ${d.vehicle.model} ${d.vehicle.variant ?? ""}`.trim(), createdAt: d.createdAt.toISOString() }))}
      leads={leads.map((l) => ({ id: l.id, status: l.status, score: l.score }))}
      activities={activities.map((a) => ({ id: a.id, type: a.type, subject: a.subject, body: a.body, user: a.user?.name ?? null, createdAt: a.createdAt.toISOString() }))}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
