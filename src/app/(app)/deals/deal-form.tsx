"use client";

import { Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { createDeal, updateDeal } from "@/app/actions/deals";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, toDateInput } from "@/components/ui/form";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { FINANCING } from "@/lib/constants";
import { calculateDeal } from "@/lib/pricing";
import { cn, formatEUR } from "@/lib/utils";
import type { Option } from "../leads/lead-form";

export type DealVehicleOption = Option & { listPrice: number; purchasePrice: number | null; taxation: string };
export type DealFormValues = {
  id: string; customerId: string; vehicleId: string; price: number; discount: number; tradeInValue: number;
  financing: string; deliveryDate: string | null; notes: string | null; salespersonId: string | null;
};

export function CalcPreview({ price, discount, tradeIn, purchasePrice, taxation }: { price: number; discount: number; tradeIn: number; purchasePrice: number | null; taxation: string }) {
  const { t, locale } = useI18n();
  const calc = calculateDeal({ price, discount, purchasePrice: purchasePrice ?? 0, taxation });
  const rows: [string, number, string?][] = [
    [t.deals.gross, calc.gross],
    ...(calc.vatShownOnInvoice ? ([[t.deals.net, calc.net], [t.deals.vat + " (19 %)", calc.vat]] as [string, number][]) : []),
    ...(!calc.vatShownOnInvoice && purchasePrice !== null ? ([[t.deals.vatMargin, calc.vat]] as [string, number][]) : []),
    ...(tradeIn > 0 ? ([[t.deals.tradeIn, -tradeIn]] as [string, number][]) : []),
  ];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500/10 via-transparent to-cyan-glow/10 p-4 ring-1 ring-inset ring-brand-400/20">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-brand-300"><Sparkles className="h-3.5 w-3.5" />{t.deals.calculation}</p>
      <dl className="space-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="tabular-nums">{formatEUR(v, locale)}</dd></div>
        ))}
        <div className="flex justify-between border-t border-tint/10 pt-2 font-semibold"><dt>{t.deals.total}</dt><dd className="tabular-nums">{formatEUR(calc.gross - tradeIn, locale)}</dd></div>
        {purchasePrice !== null && (
          <motion.div key={Math.round(calc.profit)} initial={{ scale: 0.97, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="flex justify-between">
            <dt className="text-muted">{t.deals.profit}</dt>
            <dd className={cn("font-semibold tabular-nums", calc.profit >= 0 ? "text-emerald-300" : "text-rose-300")}>{formatEUR(calc.profit, locale)}</dd>
          </motion.div>
        )}
      </dl>
      <p className="mt-3 text-[11px] text-muted">{calc.vatShownOnInvoice ? t.deals.regularNote : t.deals.marginNote}</p>
    </div>
  );
}

export function DealForm({ open, onOpenChange, deal, customers, vehicles, users, initial, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  deal?: DealFormValues;
  customers: Option[];
  vehicles: DealVehicleOption[];
  users: Option[];
  initial?: { customerId?: string | null; vehicleId?: string | null };
  onSaved?: (id?: string) => void;
}) {
  const { t } = useI18n();
  const { pending, run } = useAction();
  const [vehicleId, setVehicleId] = useState(deal?.vehicleId ?? initial?.vehicleId ?? "");
  const vehicle = useMemo(() => vehicles.find((v) => v.value === vehicleId), [vehicles, vehicleId]);
  const [price, setPrice] = useState(deal?.price ?? vehicle?.listPrice ?? 0);
  const [discount, setDiscount] = useState(deal?.discount ?? 0);
  const [tradeIn, setTradeIn] = useState(deal?.tradeInValue ?? 0);

  const pickVehicle = (vid: string) => {
    setVehicleId(vid);
    const v = vehicles.find((x) => x.value === vid);
    if (v && !deal) setPrice(v.listPrice);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={deal ? t.common.edit : t.deals.new} wide>
      <form
        action={(fd) => run<string | void>(() => (deal ? updateDeal(deal.id, fd) : createDeal(fd)), { onSuccess: (id) => { onOpenChange(false); onSaved?.(typeof id === "string" ? id : undefined); } })}
        className="grid gap-5 md:grid-cols-[1fr_280px]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.deals.customer} className="sm:col-span-2">
            <Select name="customerId" required disabled={!!deal} defaultValue={deal?.customerId ?? initial?.customerId ?? ""} placeholder="—" options={customers} />
          </Field>
          <Field label={t.deals.vehicle} className="sm:col-span-2">
            <Select name="vehicleId" required disabled={!!deal} value={vehicleId} onChange={(e) => pickVehicle(e.target.value)} placeholder="—" options={vehicles} />
          </Field>
          <Field label={t.deals.price}><Input name="price" type="number" required min={0} step={100} value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} /></Field>
          <Field label={t.deals.discount}><Input name="discount" type="number" min={0} step={100} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} /></Field>
          <Field label={t.deals.tradeIn}><Input name="tradeInValue" type="number" min={0} step={100} value={tradeIn || ""} onChange={(e) => setTradeIn(Number(e.target.value))} /></Field>
          <Field label={t.deals.financing}><Select name="financing" defaultValue={deal?.financing ?? "CASH"} options={enumOptions(t.enums.financing, FINANCING)} /></Field>
          <Field label={t.deals.deliveryDate}><Input name="deliveryDate" type="date" defaultValue={toDateInput(deal?.deliveryDate)} /></Field>
          <Field label={t.deals.salesperson}><Select name="salespersonId" defaultValue={deal?.salespersonId ?? ""} placeholder="—" options={users} /></Field>
          <Field label={t.common.notes} className="sm:col-span-2"><Textarea name="notes" maxLength={4000} defaultValue={deal?.notes ?? ""} /></Field>
        </div>
        <div className="space-y-4">
          {vehicle ? (
            <CalcPreview price={price} discount={discount} tradeIn={tradeIn} purchasePrice={vehicle.purchasePrice} taxation={vehicle.taxation} />
          ) : (
            <div className="rounded-2xl p-4 text-xs text-muted ring-1 ring-tint/10">{t.deals.vehicle} …</div>
          )}
          <p className="text-[11px] text-muted">{t.deals.automationNote}</p>
          <Button type="submit" loading={pending} className="w-full">{deal ? t.common.save : t.common.create}</Button>
        </div>
      </form>
    </Dialog>
  );
}
