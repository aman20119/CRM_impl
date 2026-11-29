"use client";

import { Fuel, Gauge, LayoutGrid, Plus, Rows3, Search, Settings2, Sparkles, Timer } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { VehicleVisual } from "@/components/vehicle-visual";
import { Badge, vehicleStatusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TiltCard } from "@/components/ui/motion";
import { useI18n } from "@/i18n/client";
import { VEHICLE_STATUSES } from "@/lib/constants";
import { cn, formatEUR, formatNumber } from "@/lib/utils";
import { VehicleForm } from "./vehicle-form";

type VehicleRow = {
  id: string; make: string; model: string; variant: string | null; condition: string; year: number; mileageKm: number; fuel: string;
  transmission: string; powerKw: number | null; listPrice: number; purchasePrice: number | null; status: string; taxation: string; imageUrl: string | null;
  vin: string; daysInStock: number; position: "above" | "fair" | "below" | "unknown"; recommendation: string;
};

const POSITION_TONE = { above: "amber", fair: "green", below: "cyan", unknown: "default" } as const;

function agingColor(days: number) {
  return days > 90 ? "from-rose-500 to-orange-400" : days > 60 ? "from-amber-400 to-yellow-300" : "from-emerald-400 to-cyan-glow";
}

export function VehiclesView({ vehicles, openNew, canEdit }: { vehicles: VehicleRow[]; openNew: boolean; canEdit: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [view, setView] = useState<"grid" | "table">("grid");
  const [query, setQuery] = useState("");
  const [condition, setCondition] = useState<"ALL" | "NEW" | "USED">("ALL");
  const [status, setStatus] = useState<string>("ACTIVE");
  const [formOpen, setFormOpen] = useState(openNew && canEdit);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter(
      (v) =>
        (condition === "ALL" || v.condition === condition) &&
        (status === "ALL" || (status === "ACTIVE" ? v.status !== "SOLD" : v.status === status)) &&
        (!q || [v.make, v.model, v.variant, v.vin].some((x) => x?.toLowerCase().includes(q))),
    );
  }, [vehicles, query, condition, status]);

  const totalValue = filtered.reduce((s, v) => s + (v.status !== "SOLD" ? v.listPrice : 0), 0);

  return (
    <div>
      <PageHeader
        title={t.vehicles.title}
        subtitle={`${t.vehicles.subtitle} · ${filtered.length} · ${formatEUR(totalValue, locale)}`}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.common.search} className="input h-10 w-52 py-0 pl-9" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input select-arrow h-10 w-40 py-0 pr-9">
              <option value="ACTIVE">{t.enums.vehicleStatus.IN_STOCK} + {t.enums.vehicleStatus.RESERVED}</option>
              <option value="ALL">{t.common.all}</option>
              {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{t.enums.vehicleStatus[s]}</option>)}
            </select>
            <div className="flex rounded-xl glass p-1">
              {(["ALL", "NEW", "USED"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setCondition(v)} className={cn("relative cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition", condition === v ? "text-white" : "text-muted hover:text-fg")}>
                  {condition === v && <motion.span layoutId="veh-cond" className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
                  <span className="relative">{v === "ALL" ? t.common.all : t.enums.condition[v]}</span>
                </button>
              ))}
            </div>
            <div className="flex rounded-xl glass p-1">
              {(["grid", "table"] as const).map((v) => (
                <button key={v} type="button" title={v === "grid" ? t.vehicles.grid : t.vehicles.table} onClick={() => setView(v)} className={cn("relative cursor-pointer rounded-lg p-1.5 transition", view === v ? "text-white" : "text-muted hover:text-fg")}>
                  {view === v && <motion.span layoutId="veh-view" className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
                  {v === "grid" ? <LayoutGrid className="relative h-4 w-4" /> : <Rows3 className="relative h-4 w-4" />}
                </button>
              ))}
            </div>
            {canEdit && <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" />{t.vehicles.new}</Button>}
          </>
        }
      />

      {filtered.length === 0 ? (
        <Card><EmptyState title={t.common.empty} hint={t.common.emptyHint} /></Card>
      ) : view === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((v, i) => (
            <motion.div key={v.id} initial={{ opacity: 0, y: 24, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: "-30px" }} transition={{ delay: (i % 4) * 0.07, duration: 0.65, ease: [0.2, 0.7, 0.2, 1] }}>
              <TiltCard max={5} className="h-full rounded-2xl">
              <Link href={`/vehicles/${v.id}`} className="group block h-full">
                <Card glow className="h-full overflow-hidden">
                  <div className="relative">
                    <VehicleVisual make={v.make} model={v.model} imageUrl={v.imageUrl} className="aspect-[16/10] transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone={vehicleStatusTone[v.status]} dot className="backdrop-blur-md">{t.enums.vehicleStatus[v.status as keyof typeof t.enums.vehicleStatus]}</Badge>
                      <Badge className="backdrop-blur-md">{t.enums.condition[v.condition as keyof typeof t.enums.condition]}</Badge>
                    </div>
                    {v.position !== "unknown" && v.status !== "SOLD" && (
                      <div className="absolute right-3 top-3">
                        <Badge tone={POSITION_TONE[v.position]} className="backdrop-blur-md"><Sparkles className="h-3 w-3" />{t.ai.position[v.position]}</Badge>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted">{v.make}</p>
                    <p className="truncate font-display text-lg font-semibold">{v.model} <span className="font-normal text-fg/70">{v.variant}</span></p>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-muted">
                      <span className="flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5" />{formatNumber(v.mileageKm, locale)} km</span>
                      <span className="flex items-center gap-1.5"><Timer className="h-3.5 w-3.5" />{v.year}</span>
                      <span className="flex items-center gap-1.5"><Fuel className="h-3.5 w-3.5" />{t.enums.fuel[v.fuel as keyof typeof t.enums.fuel]}</span>
                      <span className="flex items-center gap-1.5"><Settings2 className="h-3.5 w-3.5" />{v.powerKw ? `${v.powerKw} kW / ${Math.round(v.powerKw * 1.36)} PS` : "—"}</span>
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <p className="font-display text-xl font-semibold text-gradient">{formatEUR(v.listPrice, locale)}</p>
                        <p className="text-[10px] text-muted">{v.taxation === "MARGIN" ? t.vehicles.marginScheme : t.vehicles.inclVat}</p>
                      </div>
                      {v.status !== "SOLD" && (
                        <div className="w-24 text-right">
                          <p className="text-[10px] text-muted">{v.daysInStock} {t.ai.daysInStock}</p>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-tint/5">
                            <motion.div className={cn("h-full rounded-full bg-gradient-to-r", agingColor(v.daysInStock))} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (v.daysInStock / 120) * 100)}%` }} transition={{ delay: 0.3 + i * 0.03, duration: 1 }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </Link>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-medium">{t.vehicles.make} / {t.vehicles.model}</th>
                  <th className="px-3 py-3 font-medium">{t.vehicles.vin}</th>
                  <th className="px-3 py-3 font-medium">{t.vehicles.year}</th>
                  <th className="px-3 py-3 font-medium">{t.vehicles.mileage}</th>
                  <th className="px-3 py-3 font-medium">{t.vehicles.listPrice}</th>
                  <th className="px-3 py-3 font-medium">{t.vehicles.margin}</th>
                  <th className="px-3 py-3 font-medium">{t.ai.daysInStock}</th>
                  <th className="px-5 py-3 font-medium">{t.common.status}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v, i) => (
                  <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i * 0.02, 0.4) }} onClick={() => router.push(`/vehicles/${v.id}`)} className="cursor-pointer border-b border-tint/[0.04] transition hover:bg-tint/[0.03]">
                    <td className="px-5 py-3"><p className="font-medium">{v.make} {v.model}</p><p className="text-xs text-muted">{v.variant}</p></td>
                    <td className="px-3 py-3 font-mono text-xs text-muted">{v.vin}</td>
                    <td className="px-3 py-3">{v.year}</td>
                    <td className="px-3 py-3 tabular-nums">{formatNumber(v.mileageKm, locale)}</td>
                    <td className="px-3 py-3 font-semibold tabular-nums">{formatEUR(v.listPrice, locale)}</td>
                    <td className="px-3 py-3 tabular-nums text-emerald-300">{v.purchasePrice !== null ? formatEUR(v.listPrice - v.purchasePrice, locale) : "—"}</td>
                    <td className={cn("px-3 py-3 tabular-nums", v.daysInStock > 90 ? "text-rose-300" : v.daysInStock > 60 ? "text-amber-300" : "")}>{v.status === "SOLD" ? "—" : v.daysInStock}</td>
                    <td className="px-5 py-3"><Badge tone={vehicleStatusTone[v.status]} dot>{t.enums.vehicleStatus[v.status as keyof typeof t.enums.vehicleStatus]}</Badge></td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {canEdit && <VehicleForm open={formOpen} onOpenChange={setFormOpen} onSaved={(id) => (id ? router.push(`/vehicles/${id}`) : router.refresh())} />}
    </div>
  );
}
