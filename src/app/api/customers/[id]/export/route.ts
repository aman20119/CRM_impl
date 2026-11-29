import { NextResponse } from "next/server";
import { audit, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** GDPR Art. 15 / Art. 20 – export all personal data stored about a customer as JSON. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !["OWNER", "MANAGER"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      leads: { omit: { assignedToId: true } },
      deals: { include: { vehicle: { select: { make: true, model: true, variant: true, vin: true } } } },
      testDrives: true,
      activities: { select: { type: true, subject: true, body: true, createdAt: true } },
    },
  });
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await audit(user.id, "GDPR_EXPORT", "Customer", id);
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), customer }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="customer-${id}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
