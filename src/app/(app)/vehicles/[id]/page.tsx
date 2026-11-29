import { notFound } from "next/navigation";
import { priceInsight } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculateDeal } from "@/lib/pricing";
import { VehicleDetail } from "./vehicle-detail";

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [vehicle, pool] = await Promise.all([
    db.vehicle.findUnique({
      where: { id },
      include: {
        leads: { select: { id: true, firstName: true, lastName: true, score: true, status: true }, orderBy: { score: "desc" } },
        deals: { select: { id: true, number: true, stage: true, price: true, discount: true, customer: { select: { firstName: true, lastName: true } } } },
      },
    }),
    db.vehicle.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED"] } } }),
  ]);
  if (!vehicle) notFound();

  const showCost = user.role !== "SALES";
  const insight = priceInsight(vehicle, pool);
  const calc = calculateDeal({ price: vehicle.listPrice, purchasePrice: vehicle.purchasePrice, taxation: vehicle.taxation });
  const { leads, deals, stockSince, firstRegistration, nextInspection, purchasePrice, ...rest } = vehicle;

  return (
    <VehicleDetail
      role={user.role}
      vehicle={{
        ...rest,
        purchasePrice: showCost ? purchasePrice : null,
        stockSince: stockSince.toISOString(),
        firstRegistration: firstRegistration?.toISOString() ?? null,
        nextInspection: nextInspection?.toISOString() ?? null,
      }}
      insight={insight}
      calc={showCost ? calc : null}
      leads={leads.map((l) => ({ id: l.id, name: `${l.firstName} ${l.lastName}`, score: l.score, status: l.status }))}
      deals={deals.map((d) => ({ id: d.id, number: d.number, stage: d.stage, value: d.price - d.discount, customer: `${d.customer.firstName} ${d.customer.lastName}` }))}
    />
  );
}
