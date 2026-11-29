"use client";

import { Handshake, Plus, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { updateDealStage } from "@/app/actions/deals";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, PageHeader } from "@/components/ui/misc";
import { useI18n } from "@/i18n/client";
import { DEAL_STAGES } from "@/lib/constants";
import { cn, formatEUR } from "@/lib/utils";
import type { Option } from "../leads/lead-form";
import { DealForm, type DealVehicleOption } from "./deal-form";

type DealRow = {
  id: string; number: string; stage: string; value: number; financing: string; customer: string;
  vehicle: { make: string; title: string }; salesperson: string | null; updatedAt: string;
};

const STAGE_ACCENT: Record<string, string> = {
  QUOTE: "from-cyan-400 to-sky-500",
  NEGOTIATION: "from-amber-400 to-orange-500",
  CONTRACT: "from-[#72b6ff] to-[#2f63e6]",
  WON: "from-emerald-400 to-teal-500",
  DELIVERED: "from-[#0f2a6b] to-[#2f63e6]",
  LOST: "from-rose-400 to-red-500",
};

export function DealsView({ deals, customers, vehicles, users, initial, canEdit }: {
  deals: DealRow[]; customers: Option[]; vehicles: DealVehicleOption[]; users: Option[];
  initial: { open: boolean; customerId: string | null; vehicleId: string | null }; canEdit: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(initial.open && canEdit);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [optimistic, move] = useOptimistic(deals, (s, { id, stage }: { id: string; stage: string }) => s.map((d) => (d.id === id ? { ...d, stage } : d)));

  const pipelineValue = optimistic.filter((d) => ["QUOTE", "NEGOTIATION", "CONTRACT"].includes(d.stage)).reduce((s, d) => s + d.value, 0);
  const wonValue = optimistic.filter((d) => d.stage === "WON" || d.stage === "DELIVERED").reduce((s, d) => s + d.value, 0);

  const drop = (stage: string) => {
    const id = dragId;
    setDragId(null);
    setOverCol(null);
    if (!id || !canEdit || optimistic.find((d) => d.id === id)?.stage === stage) return;
    startTransition(async () => {
      move({ id, stage });
      const r = await updateDealStage(id, stage);
      if (r.ok) toast.success(`→ ${t.enums.dealStage[stage as keyof typeof t.enums.dealStage]}`);
      else toast.error(r.error === "FORBIDDEN" ? t.common.forbidden : r.error === "VALIDATION" ? t.deals.vehicleUnavailable : t.common.error);
    });
  };

  return (
    <div>
      <PageHeader title={t.deals.title} subtitle={t.deals.subtitle} actions={canEdit && <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" />{t.deals.new}</Button>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Card glow className="relative overflow-hidden p-5">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-cyan/30 blur-3xl" />
          <p className="flex items-center gap-2 text-xs text-muted"><Handshake className="h-4 w-4 text-brand-300" />{t.deals.pipelineValue}</p>
          <p className="mt-1 font-display text-3xl font-semibold"><AnimatedNumber value={pipelineValue} format="eur" /></p>
        </Card>
        <Card glow className="relative overflow-hidden p-5">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/30 blur-3xl" />
          <p className="flex items-center gap-2 text-xs text-muted"><TrendingUp className="h-4 w-4 text-emerald-300" />{t.enums.dealStage.WON} + {t.enums.dealStage.DELIVERED}</p>
          <p className="mt-1 font-display text-3xl font-semibold text-gradient"><AnimatedNumber value={wonValue} format="eur" /></p>
        </Card>
      </div>

      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
        {DEAL_STAGES.map((stage, ci) => {
          const items = optimistic.filter((d) => d.stage === stage);
          const total = items.reduce((s, d) => s + d.value, 0);
          return (
            <motion.div
              key={stage}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: ci * 0.06 }}
              onDragOver={(e) => { e.preventDefault(); setOverCol(stage); }}
              onDragLeave={() => setOverCol((c) => (c === stage ? null : c))}
              onDrop={(e) => { e.preventDefault(); drop(stage); }}
              className={cn("flex w-72 shrink-0 flex-col rounded-2xl glass transition-all", overCol === stage && dragId && "scale-[1.01] bg-brand-500/[0.06] ring-2 ring-brand-400/50")}
            >
              <div className="px-4 pb-2 pt-4">
                <div className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full bg-gradient-to-br", STAGE_ACCENT[stage])} />
                  <p className="flex-1 text-sm font-semibold">{t.enums.dealStage[stage]}</p>
                  <span className="rounded-full bg-tint/5 px-2 py-0.5 text-[11px] font-semibold text-muted">{items.length}</span>
                </div>
                <p className="mt-1 text-xs font-medium tabular-nums text-muted">{formatEUR(total, locale)}</p>
              </div>
              <div className={cn("mx-4 mb-3 h-0.5 rounded-full bg-gradient-to-r opacity-60", STAGE_ACCENT[stage])} />
              <div className="flex min-h-32 flex-1 flex-col gap-2.5 px-3 pb-3">
                <AnimatePresence mode="popLayout">
                  {items.map((d) => (
                    <motion.div
                      key={d.id}
                      layout
                      layoutId={d.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      draggable={canEdit}
                      onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.setData("text/plain", d.id); setDragId(d.id); }}
                      className={cn(canEdit && "cursor-grab active:cursor-grabbing")}
                    >
                      <Link href={`/deals/${d.id}`} draggable={false} className="block rounded-xl border border-tint/[0.06] bg-surface-2/70 p-3.5 transition hover:border-brand-400/30 hover:bg-surface-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-muted">{d.number}</span>
                          <Badge>{t.enums.financing[d.financing as keyof typeof t.enums.financing]}</Badge>
                        </div>
                        <p className="mt-2 truncate text-sm font-medium">{d.vehicle.title}</p>
                        <p className="truncate text-xs text-muted">{d.customer}</p>
                        <div className="mt-3 flex items-center justify-between border-t border-tint/5 pt-2.5">
                          <p className="font-display font-semibold tabular-nums">{formatEUR(d.value, locale)}</p>
                          {d.salesperson && <Avatar name={d.salesperson} size={22} />}
                        </div>
                      </Link>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {items.length === 0 && <p className="py-6 text-center text-xs text-muted/60">{t.deals.noDeals}</p>}
              </div>
            </motion.div>
          );
        })}
      </div>

      {canEdit && (
        <DealForm open={formOpen} onOpenChange={setFormOpen} customers={customers} vehicles={vehicles} users={users} initial={initial} onSaved={(id) => (id ? router.push(`/deals/${id}`) : router.refresh())} />
      )}
    </div>
  );
}
