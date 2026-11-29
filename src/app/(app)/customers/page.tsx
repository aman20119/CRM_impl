import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CustomersView } from "./customers-view";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  await requireUser();
  const [{ new: openNew }, customers, users] = await Promise.all([
    searchParams,
    db.customer.findMany({
      orderBy: { createdAt: "desc" },
      include: { owner: { select: { name: true } }, deals: { where: { stage: { in: ["WON", "DELIVERED"] } }, select: { price: true, discount: true } }, _count: { select: { deals: true } } },
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);

  return (
    <CustomersView
      openNew={openNew === "1"}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
      customers={customers.map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        company: c.company,
        type: c.type,
        email: c.email,
        phone: c.phone,
        city: c.city,
        owner: c.owner?.name ?? null,
        deals: c._count.deals,
        value: c.deals.reduce((s, d) => s + d.price - d.discount, 0),
        consent: c.consentEmail || c.consentPhone || c.consentWhatsapp,
        createdAt: c.createdAt.toISOString(),
      }))}
    />
  );
}
