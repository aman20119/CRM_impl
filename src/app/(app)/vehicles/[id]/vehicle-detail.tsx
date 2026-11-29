"use client";

import { ArrowLeft, BrainCircuit, CalendarCheck, FileText, Handshake, Magnet, Pencil, Sparkles, Trash2, Wand2 } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { applySuggestedPrice, deleteVehicle } from "@/app/actions/vehicles";
import { VehicleVisual } from "@/components/vehicle-visual";
import { Badge, dealStageTone, leadStatusTone, vehicleStatusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { AiBadge } from "@/components/ui/misc";
import { ScoreRing } from "@/components/ui/score-ring";
import { useAction } from "@/components/ui/use-action";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import type { PriceInsight } from "@/lib/ai";
import type { DealCalculation } from "@/lib/pricing";
import { cn, daysBetween, formatDate, formatEUR, formatNumber } from "@/lib/utils";
import { VehicleForm, type VehicleFormValues } from "../vehicle-form";

export function VehicleDetail({ vehicle, insight, calc, leads, deals, role }: {
  vehicle: Omit<VehicleFormValues, "purchasePrice"> & { purchasePrice: number | null; stockSince: string };
  insight: PriceInsight;
  calc: DealCalculation | null;
  leads: { id: string; name: string; score: number; status: string }[];
  deals: { id: string; number: string; stage: string; value: number; customer: string }[];
  role: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [editOpen, setEditOpen] = useState(false);
  const isAdmin = role === "OWNER" || role === "MANAGER";
  const canEdit = isAdmin;
  const huDays = vehicle.nextInspection ? daysBetween(new Date(), new Date(vehicle.nextInspection)) : null;

  const prices = [insight.marketPrice, vehicle.listPrice, insight.suggestedPrice, vehicle.purchasePrice].filter((p): p is number => p !== null);
  const min = Math.min(...prices) * 0.95;
  const max = Math.max(...prices) * 1.05;
  const pos = (p: number) => `${((p - min) / (max - min)) * 100}%`;

  const specs: [string, React.ReactNode][] = [
    [t.vehicles.vin, <span key="vin" className="font-mono text-xs">{vehicle.vin}</span>],
    [t.vehicles.hsn + " / " + t.vehicles.tsn, `${vehicle.hsn ?? "—"} / ${vehicle.tsn ?? "—"}`],
    [t.vehicles.year, vehicle.year],
    [t.vehicles.firstRegistration, formatDate(vehicle.firstRegistration, locale)],
    [t.vehicles.mileage, `${formatNumber(vehicle.mileageKm, locale)} km`],
    [t.vehicles.fuel, t.enums.fuel[vehicle.fuel as keyof typeof t.enums.fuel]],
    [t.vehicles.transmission, t.enums.transmission[vehicle.transmission as keyof typeof t.enums.transmission]],
    [t.vehicles.power, vehicle.powerKw ? `${vehicle.powerKw} kW (${Math.round(vehicle.powerKw * 1.36)} PS)` : "—"],
    [t.vehicles.color, vehicle.color ?? "—"],
    [t.vehicles.bodyType, vehicle.bodyType ?? "—"],
    [t.vehicles.previousOwners, vehicle.previousOwners],
    [t.vehicles.stockSince, formatDate(vehicle.stockSince, locale)],
  ];

  return (
    <div className="space-y-6">
      <Link href="/vehicles" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="h-4 w-4" />{t.common.back}</Link>

      <Card glow className="overflow-hidden">
        <div className="grid lg:grid-cols-[1.2fr_1fr]">
          <VehicleVisual make={vehicle.make} model={vehicle.model} imageUrl={vehicle.imageUrl} large className="aspect-[16/9] lg:aspect-auto lg:min-h-[320px]" />
          <div className="relative p-6 lg:p-8">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={vehicleStatusTone[vehicle.status]} dot>{t.enums.vehicleStatus[vehicle.status as keyof typeof t.enums.vehicleStatus]}</Badge>
              <Badge>{t.enums.condition[vehicle.condition as keyof typeof t.enums.condition]}</Badge>
              <Badge tone="violet">{t.enums.taxation[vehicle.taxation as keyof typeof t.enums.taxation]}</Badge>
            </div>
            <p className="mt-4 text-sm font-medium uppercase tracking-widest text-muted">{vehicle.make}</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{vehicle.model}</h1>
            <p className="text-fg/70">{vehicle.variant}</p>
            <p className="mt-5 font-display text-4xl font-semibold text-gradient">{formatEUR(vehicle.listPrice, locale)}</p>
            <p className="text-xs text-muted">{vehicle.taxation === "MARGIN" ? t.deals.marginNote : t.deals.regularNote}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {vehicle.status !== "SOLD" && <Button asChild><Link href={`/deals?new=1&vehicle=${vehicle.id}`}><Handshake className="h-4 w-4" />{t.deals.new}</Link></Button>}
              {vehicle.status !== "SOLD" && <Button asChild variant="secondary"><Link href={`/test-drives?new=1&vehicle=${vehicle.id}`}><CalendarCheck className="h-4 w-4" />{t.testDrives.new}</Link></Button>}
              {canEdit && <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" />{t.common.edit}</Button>}
              {isAdmin && (
                <Button variant="danger" size="icon" title={t.common.delete} onClick={() => confirm(t.common.deleteConfirm) && run(() => deleteVehicle(vehicle.id), { success: t.common.deleted, onSuccess: () => router.push("/vehicles") })}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {vehicle.status !== "SOLD" && (
            <Card glow className="relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-px shimmer" />
              <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-cyan-glow/15 blur-3xl" />
              <CardHeader title={t.ai.priceEngine} hint={insight.comparables ? fmt(t.ai.comparables, { n: insight.comparables }) : t.ai.noComparables} icon={<BrainCircuit className="h-4 w-4" />} action={<AiBadge label={t.ai.badge} />} />
              <div className="relative p-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    { label: t.ai.marketPrice, value: insight.marketPrice, cls: "text-fg" },
                    { label: t.vehicles.listPrice, value: vehicle.listPrice, cls: "text-fg" },
                    { label: t.ai.suggestedPrice, value: insight.suggestedPrice, cls: "text-gradient" },
                  ].map((s, i) => (
                    <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 * i }} className="rounded-xl bg-tint/[0.03] p-4 ring-1 ring-tint/5">
                      <p className="text-xs text-muted">{s.label}</p>
                      <p className={cn("mt-1 font-display text-2xl font-semibold tabular-nums", s.cls)}>{s.value !== null ? formatEUR(s.value, locale) : "—"}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="relative mt-10 mb-8 h-2 rounded-full bg-gradient-to-r from-cyan-glow/40 via-emerald-400/40 to-amber-400/40">
                  {[
                    ...(vehicle.purchasePrice !== null ? [{ p: vehicle.purchasePrice, label: t.vehicles.purchasePrice.split(" (")[0], cls: "bg-slate-400" }] : []),
                    ...(insight.marketPrice ? [{ p: insight.marketPrice, label: t.ai.marketPrice, cls: "bg-emerald-400" }] : []),
                    { p: vehicle.listPrice, label: t.vehicles.listPrice.split(" (")[0], cls: "bg-white" },
                    { p: insight.suggestedPrice, label: t.ai.suggestedPrice, cls: "bg-gradient-to-br from-brand-400 to-brand-cyan shadow-[0_0_12px_rgb(16_174_232)]" },
                  ].map((m, i) => (
                    <motion.div key={m.label} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" initial={{ left: "0%", opacity: 0 }} animate={{ left: pos(m.p), opacity: 1 }} transition={{ delay: 0.3 + i * 0.12, duration: 1, ease: [0.2, 0.7, 0.2, 1] }}>
                      <span className={cn("block h-4 w-4 rounded-full ring-4 ring-bg", m.cls)} />
                      <span className={cn("absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-muted", i % 2 ? "top-6" : "-top-6")}>{m.label}</span>
                    </motion.div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-500/15 to-cyan-glow/10 p-4 ring-1 ring-inset ring-brand-400/20">
                  <Sparkles className="h-5 w-5 text-brand-300" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{t.ai.recommendation[insight.recommendation]}</p>
                    <p className="text-xs text-muted">{t.ai.position[insight.position]}{insight.deltaPct !== null ? ` (${insight.deltaPct > 0 ? "+" : ""}${insight.deltaPct.toFixed(1)}%)` : ""} · {insight.daysInStock} {t.ai.daysInStock}</p>
                  </div>
                  {isAdmin && insight.suggestedPrice !== vehicle.listPrice && (
                    <Button size="sm" loading={pending} onClick={() => run(() => applySuggestedPrice(vehicle.id))}>
                      <Wand2 className="h-3.5 w-3.5" /> {formatEUR(insight.suggestedPrice, locale)}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title={t.common.details} icon={<FileText className="h-4 w-4" />} />
            <dl className="grid gap-x-8 gap-y-3 p-5 text-sm sm:grid-cols-2">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-tint/[0.04] pb-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
            </dl>
            {vehicle.features && (
              <div className="flex flex-wrap gap-1.5 px-5 pb-5">
                {vehicle.features.split(",").map((f) => f.trim()).filter(Boolean).map((f) => <Badge key={f} tone="brand">{f}</Badge>)}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {calc && vehicle.purchasePrice !== null && (
            <Card>
              <CardHeader title={t.vehicles.margin} icon={<Sparkles className="h-4 w-4" />} />
              <dl className="space-y-2.5 p-5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">{t.vehicles.purchasePrice}</dt><dd className="tabular-nums">{formatEUR(vehicle.purchasePrice, locale)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t.deals.gross}</dt><dd className="tabular-nums">{formatEUR(calc.gross, locale)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{calc.vatShownOnInvoice ? t.deals.vat : t.deals.vatMargin}</dt><dd className="tabular-nums">{formatEUR(calc.vat, locale)}</dd></div>
                <div className="flex justify-between border-t border-tint/5 pt-2.5 font-semibold"><dt>{t.deals.profit}</dt><dd className={cn("tabular-nums", calc.profit >= 0 ? "text-emerald-300" : "text-rose-300")}>{formatEUR(calc.profit, locale)}</dd></div>
              </dl>
            </Card>
          )}

          <Card>
            <CardHeader title="TÜV · ZB II" icon={<CalendarCheck className="h-4 w-4" />} />
            <dl className="space-y-2.5 p-5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">{t.vehicles.nextInspection}</dt>
                <dd className={cn("font-medium", huDays !== null && huDays <= 60 && "text-amber-300", huDays !== null && huDays < 0 && "text-rose-300")}>{formatDate(vehicle.nextInspection, locale)}</dd>
              </div>
              <div className="flex justify-between"><dt className="text-muted">{t.vehicles.titleLocation}</dt><dd className="font-medium">{t.enums.titleLocation[vehicle.titleLocation as keyof typeof t.enums.titleLocation]}</dd></div>
            </dl>
          </Card>

          <Card>
            <CardHeader title={t.nav.leads} icon={<Magnet className="h-4 w-4" />} />
            <ul className="space-y-1 p-3">
              {leads.length === 0 && <li className="px-2 py-2 text-sm text-muted">{t.common.empty}</li>}
              {leads.map((l) => (
                <li key={l.id}>
                  <Link href={`/leads/${l.id}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-tint/[0.04]">
                    <ScoreRing score={l.score} size={32} />
                    <span className="flex-1 truncate text-sm">{l.name}</span>
                    <Badge tone={leadStatusTone[l.status]}>{t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {deals.length > 0 && (
            <Card>
              <CardHeader title={t.nav.deals} icon={<Handshake className="h-4 w-4" />} />
              <ul className="space-y-1 p-3">
                {deals.map((d) => (
                  <li key={d.id}>
                    <Link href={`/deals/${d.id}`} className="flex items-center gap-3 rounded-xl p-2 text-sm transition hover:bg-tint/[0.04]">
                      <span className="flex-1 truncate">{d.number} · {d.customer}</span>
                      <Badge tone={dealStageTone[d.stage]}>{t.enums.dealStage[d.stage as keyof typeof t.enums.dealStage]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {canEdit && <VehicleForm open={editOpen} onOpenChange={setEditOpen} vehicle={{ ...vehicle, purchasePrice: vehicle.purchasePrice ?? 0 }} onSaved={() => router.refresh()} />}
    </div>
  );
}
