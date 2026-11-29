import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { COMPANY } from "@/lib/company";
import { db } from "@/lib/db";
import { calculateDeal } from "@/lib/pricing";
import { DealDetail } from "./deal-detail";

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [deal, users] = await Promise.all([
    db.deal.findUnique({
      where: { id },
      include: {
        customer: true,
        vehicle: true,
        salesperson: { select: { name: true } },
        activities: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
      },
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);
  if (!deal) notFound();

  const showCost = user.role !== "SALES";
  const calc = calculateDeal({ price: deal.price, discount: deal.discount, purchasePrice: deal.vehicle.purchasePrice, taxation: deal.taxation });
  const c = deal.customer;
  const v = deal.vehicle;

  return (
    <DealDetail
      role={user.role}
      company={COMPANY}
      deal={{
        id: deal.id,
        number: deal.number,
        stage: deal.stage,
        price: deal.price,
        discount: deal.discount,
        tradeInValue: deal.tradeInValue,
        financing: deal.financing,
        taxation: deal.taxation,
        deliveryDate: deal.deliveryDate?.toISOString() ?? null,
        notes: deal.notes,
        customerId: deal.customerId,
        vehicleId: deal.vehicleId,
        salespersonId: deal.salespersonId,
        salesperson: deal.salesperson?.name ?? null,
        createdAt: deal.createdAt.toISOString(),
      }}
      calc={{ gross: calc.gross, net: calc.net, vat: calc.vatShownOnInvoice || showCost ? calc.vat : null, profit: showCost ? calc.profit : null, vatShownOnInvoice: calc.vatShownOnInvoice }}
      purchasePrice={showCost ? v.purchasePrice : null}
      customer={{ id: c.id, name: `${c.firstName} ${c.lastName}`, company: c.company, vatId: c.vatId, address: [c.street, `${c.zip ?? ""} ${c.city ?? ""}`.trim()].filter(Boolean).join(", "), email: c.email, phone: c.phone }}
      vehicle={{
        id: v.id, make: v.make, model: v.model, variant: v.variant, vin: v.vin, year: v.year, mileageKm: v.mileageKm, condition: v.condition,
        firstRegistration: v.firstRegistration?.toISOString() ?? null, color: v.color, fuel: v.fuel, powerKw: v.powerKw, imageUrl: v.imageUrl,
      }}
      activities={deal.activities.map((a) => ({ id: a.id, type: a.type, subject: a.subject, body: a.body, user: a.user?.name ?? null, createdAt: a.createdAt.toISOString() }))}
      users={users.map((u) => ({ value: u.id, label: u.name }))}
    />
  );
}
