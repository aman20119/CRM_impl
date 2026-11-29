"use client";

import { ArrowLeft, Car, Check, Pencil, Printer, Receipt, Trash2, UserRound } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteDeal, updateDealStage } from "@/app/actions/deals";
import { ActivityPanel, type ActivityItem } from "@/components/activity";
import { MessageComposer } from "@/components/message-composer";
import { VehicleVisual } from "@/components/vehicle-visual";
import { Badge, dealStageTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import type { COMPANY } from "@/lib/company";
import { DEAL_STAGES } from "@/lib/constants";
import { cn, formatDate, formatEUR, formatNumber } from "@/lib/utils";
import type { Option } from "../../leads/lead-form";
import { DealForm, type DealFormValues } from "../deal-form";

type Calc = { gross: number; net: number; vat: number | null; profit: number | null; vatShownOnInvoice: boolean };
type VehicleInfo = {
  id: string; make: string; model: string; variant: string | null; vin: string; year: number; mileageKm: number; condition: string;
  firstRegistration: string | null; color: string | null; fuel: string; powerKw: number | null; imageUrl: string | null;
};
type CustomerInfo = { id: string; name: string; company: string | null; vatId: string | null; address: string; email: string | null; phone: string | null };

const FLOW = DEAL_STAGES.filter((s) => s !== "LOST");

export function DealDetail({ deal, calc, purchasePrice, customer, vehicle, activities, users, role, company }: {
  deal: DealFormValues & { number: string; stage: string; taxation: string; salesperson: string | null; createdAt: string };
  calc: Calc; purchasePrice: number | null; customer: CustomerInfo; vehicle: VehicleInfo; activities: ActivityItem[]; users: Option[];
  role: string; company: typeof COMPANY;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [editOpen, setEditOpen] = useState(false);
  const locked = (deal.stage === "WON" || deal.stage === "DELIVERED") && role === "SALES";
  const canEdit = role !== "ACCOUNTING" && !locked;
  const canDelete = (role === "OWNER" || role === "MANAGER") && ["QUOTE", "NEGOTIATION", "LOST"].includes(deal.stage);
  const stageIdx = FLOW.indexOf(deal.stage as (typeof FLOW)[number]);
  const isContract = ["CONTRACT", "WON", "DELIVERED"].includes(deal.stage);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/deals" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="h-4 w-4" />{t.common.back}</Link>
      </div>

      <Card glow className="relative overflow-hidden p-6 print:hidden">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-cyan/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-cyan shadow-lg shadow-brand-500/30"><Receipt className="h-6 w-6 text-white" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{deal.number}</h1>
              <Badge tone={dealStageTone[deal.stage]} dot>{t.enums.dealStage[deal.stage as keyof typeof t.enums.dealStage]}</Badge>
              <Badge tone="violet">{t.enums.taxation[deal.taxation as keyof typeof t.enums.taxation]}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">{customer.name} · {vehicle.make} {vehicle.model} · {formatDate(deal.createdAt, locale)}</p>
          </div>
          <p className="font-display text-3xl font-semibold text-gradient">{formatEUR(calc.gross, locale)}</p>
          <div className="flex flex-wrap gap-2">
            <MessageComposer target={{ type: "deal", id: deal.id }} />
            <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" />{t.deals.print}</Button>
            {canEdit && <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" />{t.common.edit}</Button>}
            {canDelete && (
              <Button variant="danger" size="icon" title={t.common.delete} onClick={() => confirm(t.common.deleteConfirm) && run(() => deleteDeal(deal.id), { success: t.common.deleted, onSuccess: () => router.push("/deals") })}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-8">
          <div className="absolute left-0 right-0 top-4 h-0.5 bg-tint/10" />
          <motion.div className="absolute left-0 top-4 h-0.5 bg-gradient-to-r from-cyan-glow via-brand-500 to-brand-cyan" initial={{ width: 0 }} animate={{ width: stageIdx >= 0 ? `${(stageIdx / (FLOW.length - 1)) * 100}%` : "0%" }} transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }} />
          <ol className="relative flex justify-between">
            {FLOW.map((s, i) => {
              const done = stageIdx >= i;
              return (
                <li key={s} className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    disabled={!canEdit || pending || s === deal.stage}
                    onClick={() => run(() => updateDealStage(deal.id, s), { success: `→ ${t.enums.dealStage[s]}` })}
                    className={cn(
                      "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition disabled:cursor-default",
                      done ? "bg-gradient-to-br from-brand-500 to-brand-cyan text-white shadow-[0_0_16px_rgb(47_99_230/0.6)]" : "bg-surface-2 text-muted ring-1 ring-tint/10 hover:ring-brand-400/50",
                    )}
                  >
                    {done && s !== deal.stage ? <Check className="h-4 w-4" /> : i + 1}
                  </button>
                  <span className={cn("text-[11px] font-medium", s === deal.stage ? "text-fg" : "text-muted")}>{t.enums.dealStage[s]}</span>
                </li>
              );
            })}
          </ol>
        </div>
        {canEdit && deal.stage !== "LOST" && (
          <div className="relative mt-5 flex justify-end">
            <Button size="sm" variant="ghost" onClick={() => run(() => updateDealStage(deal.id, "LOST"), { success: `→ ${t.enums.dealStage.LOST}` })} className="text-rose-300">{t.enums.dealStage.LOST}</Button>
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-3 print:hidden">
        <div className="space-y-6 xl:col-span-2">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="overflow-hidden">
              <VehicleVisual make={vehicle.make} model={vehicle.model} imageUrl={vehicle.imageUrl} className="aspect-[16/8]" />
              <div className="p-5">
                <p className="flex items-center gap-1.5 text-xs text-muted"><Car className="h-3.5 w-3.5" />{t.deals.vehicle}</p>
                <Link href={`/vehicles/${vehicle.id}`} className="mt-1 block font-medium hover:underline">{vehicle.make} {vehicle.model} {vehicle.variant}</Link>
                <p className="mt-1 font-mono text-xs text-muted">{vehicle.vin}</p>
                <p className="mt-1 text-xs text-muted">{vehicle.year} · {formatNumber(vehicle.mileageKm, locale)} km · {t.enums.fuel[vehicle.fuel as keyof typeof t.enums.fuel]}</p>
              </div>
            </Card>
            <Card className="p-5">
              <p className="flex items-center gap-1.5 text-xs text-muted"><UserRound className="h-3.5 w-3.5" />{t.deals.customer}</p>
              <Link href={`/customers/${customer.id}`} className="mt-1 block text-lg font-medium hover:underline">{customer.name}</Link>
              {customer.company && <p className="text-sm text-fg/80">{customer.company}{customer.vatId ? ` · ${customer.vatId}` : ""}</p>}
              <p className="mt-2 text-sm text-muted">{customer.address}</p>
              <p className="text-sm text-muted">{customer.email}</p>
              <p className="text-sm text-muted">{customer.phone}</p>
              <div className="mt-4 space-y-1.5 border-t border-tint/5 pt-4 text-sm">
                <div className="flex justify-between"><span className="text-muted">{t.deals.financing}</span><span>{t.enums.financing[deal.financing as keyof typeof t.enums.financing]}</span></div>
                <div className="flex justify-between"><span className="text-muted">{t.deals.deliveryDate}</span><span>{formatDate(deal.deliveryDate, locale)}</span></div>
                <div className="flex justify-between"><span className="text-muted">{t.deals.salesperson}</span><span>{deal.salesperson ?? "—"}</span></div>
              </div>
            </Card>
          </div>
          <ActivityPanel items={activities} target={{ dealId: deal.id, customerId: customer.id }} />
        </div>

        <Card glow className="relative h-fit overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px shimmer" />
          <CardHeader title={t.deals.calculation} icon={<Receipt className="h-4 w-4" />} />
          <dl className="space-y-2.5 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{t.deals.price}</dt><dd className="tabular-nums">{formatEUR(deal.price, locale)}</dd></div>
            {deal.discount > 0 && <div className="flex justify-between"><dt className="text-muted">{t.deals.discount}</dt><dd className="tabular-nums text-rose-300">−{formatEUR(deal.discount, locale)}</dd></div>}
            <div className="flex justify-between font-medium"><dt>{t.deals.gross}</dt><dd className="tabular-nums">{formatEUR(calc.gross, locale)}</dd></div>
            {calc.vatShownOnInvoice && <div className="flex justify-between"><dt className="text-muted">{t.deals.net}</dt><dd className="tabular-nums">{formatEUR(calc.net, locale)}</dd></div>}
            {calc.vat !== null && <div className="flex justify-between"><dt className="text-muted">{calc.vatShownOnInvoice ? `${t.deals.vat} (19 %)` : t.deals.vatMargin}</dt><dd className="tabular-nums">{formatEUR(calc.vat, locale)}</dd></div>}
            {deal.tradeInValue > 0 && <div className="flex justify-between"><dt className="text-muted">{t.deals.tradeIn}</dt><dd className="tabular-nums">−{formatEUR(deal.tradeInValue, locale)}</dd></div>}
            <div className="flex justify-between border-t border-tint/10 pt-2.5 text-base font-semibold"><dt>{t.deals.total}</dt><dd className="tabular-nums">{formatEUR(calc.gross - deal.tradeInValue, locale)}</dd></div>
            {purchasePrice !== null && calc.profit !== null && (
              <div className="mt-3 rounded-xl bg-emerald-500/[0.07] p-3 ring-1 ring-emerald-400/15">
                <div className="flex justify-between text-xs"><dt className="text-muted">{t.vehicles.purchasePrice}</dt><dd className="tabular-nums">{formatEUR(purchasePrice, locale)}</dd></div>
                <div className="mt-1 flex justify-between font-semibold"><dt>{t.deals.profit}</dt><dd className={cn("tabular-nums", calc.profit >= 0 ? "text-emerald-300" : "text-rose-300")}>{formatEUR(calc.profit, locale)}</dd></div>
              </div>
            )}
            <p className="pt-2 text-[11px] leading-relaxed text-muted">{calc.vatShownOnInvoice ? t.deals.regularNote : t.deals.marginNote}</p>
          </dl>
        </Card>
      </div>

      <section className="print-area hidden print:block">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            <p className="text-xl font-bold">{company.name}</p>
            <p className="text-xs">{company.street} · {company.zipCity}</p>
            <p className="text-xs">{company.phone} · {company.email}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">{isContract ? t.deals.contractTitle : t.deals.quoteTitle}</p>
            <p className="text-sm">{t.deals.number}: {deal.number}</p>
            <p className="text-sm">{formatDate(new Date(), locale)}</p>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-8 text-sm">
          <div><p className="text-xs font-semibold uppercase">{t.deals.seller}</p><p>{company.name}</p><p>{company.street}</p><p>{company.zipCity}</p><p>USt-IdNr.: {company.vatId}</p></div>
          <div><p className="text-xs font-semibold uppercase">{t.deals.buyer}</p><p>{customer.company ?? customer.name}</p>{customer.company && <p>{customer.name}</p>}<p>{customer.address}</p>{customer.vatId && <p>USt-IdNr.: {customer.vatId}</p>}</div>
        </div>
        <table className="mt-8 w-full text-sm">
          <tbody>
            {[
              [t.deals.vehicle, `${vehicle.make} ${vehicle.model} ${vehicle.variant ?? ""}`],
              [t.vehicles.vin, vehicle.vin],
              [t.vehicles.condition, t.enums.condition[vehicle.condition as keyof typeof t.enums.condition]],
              [t.vehicles.firstRegistration, formatDate(vehicle.firstRegistration, locale)],
              [t.vehicles.mileage, `${formatNumber(vehicle.mileageKm, locale)} km`],
              [t.vehicles.color, vehicle.color ?? "—"],
              [t.vehicles.power, vehicle.powerKw ? `${vehicle.powerKw} kW` : "—"],
            ].map(([k, v]) => <tr key={k} className="border-b"><td className="py-1.5 pr-4 font-medium">{k}</td><td className="py-1.5">{v}</td></tr>)}
          </tbody>
        </table>
        <table className="mt-6 w-full text-sm">
          <tbody>
            <tr><td className="py-1">{t.deals.price}</td><td className="text-right">{formatEUR(deal.price, locale)}</td></tr>
            {deal.discount > 0 && <tr><td className="py-1">{t.deals.discount}</td><td className="text-right">−{formatEUR(deal.discount, locale)}</td></tr>}
            {calc.vatShownOnInvoice && <tr><td className="py-1">{t.deals.net}</td><td className="text-right">{formatEUR(calc.net, locale)}</td></tr>}
            {calc.vatShownOnInvoice && calc.vat !== null && <tr><td className="py-1">{t.deals.vat} 19 %</td><td className="text-right">{formatEUR(calc.vat, locale)}</td></tr>}
            <tr className="border-t font-bold"><td className="py-1.5">{t.deals.gross}</td><td className="text-right">{formatEUR(calc.gross, locale)}</td></tr>
            {deal.tradeInValue > 0 && <tr><td className="py-1">{t.deals.tradeIn}</td><td className="text-right">−{formatEUR(deal.tradeInValue, locale)}</td></tr>}
            <tr className="border-t text-base font-bold"><td className="py-1.5">{t.deals.total}</td><td className="text-right">{formatEUR(calc.gross - deal.tradeInValue, locale)}</td></tr>
          </tbody>
        </table>
        <p className="mt-4 text-xs">{calc.vatShownOnInvoice ? t.deals.regularNote : t.deals.marginNote}</p>
        <p className="mt-1 text-xs">{t.deals.financing}: {t.enums.financing[deal.financing as keyof typeof t.enums.financing]}{deal.deliveryDate ? ` · ${t.deals.deliveryDate}: ${formatDate(deal.deliveryDate, locale)}` : ""}</p>
        {isContract && (
          <div className="mt-16 grid grid-cols-2 gap-12 text-xs">
            <div className="border-t pt-1">{t.deals.signature} {t.deals.seller}</div>
            <div className="border-t pt-1">{t.deals.signature} {t.deals.buyer}</div>
          </div>
        )}
        <p className="mt-10 border-t pt-2 text-[10px]">{company.name} · {company.register} · GF: {company.managingDirector} · IBAN {company.iban}</p>
      </section>

      {canEdit && <DealForm open={editOpen} onOpenChange={setEditOpen} deal={deal} customers={[{ value: customer.id, label: customer.name }]} vehicles={[{ value: vehicle.id, label: `${vehicle.make} ${vehicle.model}`, listPrice: deal.price, purchasePrice, taxation: deal.taxation }]} users={users} onSaved={() => router.refresh()} />}
    </div>
  );
}
