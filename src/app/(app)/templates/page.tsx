import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TemplatesView } from "./templates-view";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const user = await requireUser();
  const templates = await db.messageTemplate.findMany({
    orderBy: [{ channel: "asc" }, { category: "asc" }, { name: "asc" }],
    select: { id: true, key: true, name: true, channel: true, category: true, locale: true, subject: true, body: true, marketing: true, active: true },
  });
  return <TemplatesView templates={templates} canManage={user.role === "OWNER" || user.role === "MANAGER"} userName={user.name} />;
}
