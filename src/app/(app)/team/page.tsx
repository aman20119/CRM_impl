import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TeamView } from "./team-view";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const me = await requireUser(["OWNER", "MANAGER"]);
  const users = await db.user.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: {
      id: true, name: true, email: true, role: true, active: true, createdAt: true,
      deals: { where: { stage: { in: ["WON", "DELIVERED"] } }, select: { price: true, discount: true } },
      _count: { select: { leads: { where: { status: { notIn: ["WON", "LOST"] } } } } },
    },
  });

  return (
    <TeamView
      me={{ id: me.id, role: me.role }}
      users={users.map((u) => ({
        id: u.id, name: u.name, email: u.email, role: u.role, active: u.active,
        wonDeals: u.deals.length, revenue: u.deals.reduce((s, d) => s + d.price - d.discount, 0), openLeads: u._count.leads,
      }))}
    />
  );
}
