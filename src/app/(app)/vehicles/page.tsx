import type { Metadata } from "next";
import { priceInsight } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { VehiclesView } from "./vehicles-view";

export const metadata: Metadata = { title: "Inventory" };

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await requireUser();
  const [{ new: openNew }, vehicles] = await Promise.all([searchParams, db.vehicle.findMany({ orderBy: { stockSince: "desc" } })]);
  const pool = vehicles.filter((v) => v.status === "IN_STOCK" || v.status === "RESERVED");
  const showCost = user.role !== "SALES";

  return (
    <VehiclesView
      openNew={openNew === "1"}
      canEdit={user.role === "OWNER" || user.role === "MANAGER"}
      vehicles={vehicles.map((v) => {
        const p = priceInsight(v, pool);
        return {
          id: v.id,
          make: v.make,
          model: v.model,
          variant: v.variant,
          condition: v.condition,
          year: v.year,
          mileageKm: v.mileageKm,
          fuel: v.fuel,
          transmission: v.transmission,
          powerKw: v.powerKw,
          listPrice: v.listPrice,
          purchasePrice: showCost ? v.purchasePrice : null,
          status: v.status,
          taxation: v.taxation,
          imageUrl: v.imageUrl,
          vin: v.vin,
          daysInStock: p.daysInStock,
          position: p.position,
          recommendation: p.recommendation,
        };
      })}
    />
  );
}
