"use client";

import { CalendarClock, KanbanSquare, List, Plus, Search, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useOptimistic, useState, startTransition } from "react";
import { updateLeadStatus } from "@/app/actions/leads";
import { Badge, leadStatusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AiBadge, Avatar, EmptyState, PageHeader } from "@/components/ui/misc";
import { ScoreRing } from "@/components/ui/score-ring";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import type { NextAction } from "@/lib/ai";
import { LEAD_STATUSES } from "@/lib/constants";
import { cn, formatDate, formatEUR } from "@/lib/utils";
import { LeadForm, type Option } from "./lead-form";

type LeadRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  status: string;
  score: number;
  budget: number | null;
  vehicle: string | null;
  assignedTo: string | null;
  nextFollowUp: string | null;
  action: NextAction;
  createdAt: string;
};

const COLUMN_ACCENT: Record<string, string> = {
  NEW: "from-cyan-400 to-sky-500",
  CONTACTED: "from-brand-400 to-brand-600",
  TEST_DRIVE: "from-[#72b6ff] to-[#2f63e6]",
  NEGOTIATION: "from-amber-400 to-orange-500",
  WON: "from-emerald-400 to-teal-500",
  LOST: "from-rose-400 to-red-500",
};

const URGENCY_CLS = { high: "text-orange-300", medium: "text-brand-300", low: "text-muted" };

function LeadCard({ lead, onDragStart }: { lead: LeadRow; onDragStart: (id: string) => void }) {
  const { t, locale } = useI18n();
  const overdue = lead.nextFollowUp && new Date(lead.nextFollowUp) < new Date();
  return (
    <motion.div
      layout
      layoutId={lead.id}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: "spring", damping: 25, stiffness: 300 }}
      draggable
      onDragStartCapture={(e: React.DragEvent) => {
        e.dataTransfer.setData("text/plain", lead.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(lead.id);
      }}
      className="group cursor-grab active:cursor-grabbing"
    >
      <Link href={`/leads/${lead.id}`} draggable={false} className="block rounded-xl border border-tint/[0.06] bg-surface-2/70 p-3.5 transition hover:border-brand-400/30 hover:bg-surface-2 hover:shadow-[0_8px_30px_-12px_rgb(47_99_230/0.5)]">
        <div className="flex items-start gap-3">
          <ScoreRing score={lead.score} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{lead.name}</p>
            <p className="truncate text-xs text-muted">{lead.vehicle ?? "—"}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge>{t.enums.leadSource[lead.source as keyof typeof t.enums.leadSource]}</Badge>
          {lead.budget && <Badge tone="green">{formatEUR(lead.budget, locale)}</Badge>}
        </div>
        {lead.action.key !== "none" && (
          <p className={cn("mt-2.5 flex items-center gap-1.5 text-[11px] font-medium", URGENCY_CLS[lead.action.urgency])}>
            <Zap className="h-3 w-3" /> {t.ai.actions[lead.action.key as keyof typeof t.ai.actions]}
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between border-t border-tint/5 pt-2.5">
          {lead.assignedTo ? <Avatar name={lead.assignedTo} size={22} /> : <span />}
          {lead.nextFollowUp && (
            <span className={cn("flex items-center gap-1 text-[11px]", overdue ? "text-rose-300" : "text-muted")}>
              <CalendarClock className="h-3 w-3" /> {formatDate(lead.nextFollowUp, locale)}
            </span>
          )}
        </div>
      </Link>
    </motion.div>
  );
}

export function LeadsView({ leads, vehicles, users, openNew }: { leads: LeadRow[]; vehicles: Option[]; users: Option[]; openNew: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [view, setView] = useState<"board" | "list">("board");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(openNew);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [optimistic, moveOptimistic] = useOptimistic(leads, (state, { id, status }: { id: string; status: string }) =>
    state.map((l) => (l.id === id ? { ...l, status } : l)),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? optimistic.filter((l) => [l.name, l.email, l.vehicle].some((v) => v?.toLowerCase().includes(q))) : optimistic;
  }, [optimistic, query]);

  const drop = (status: string) => {
    const id = dragId;
    setOverCol(null);
    setDragId(null);
    if (!id || optimistic.find((l) => l.id === id)?.status === status) return;
    startTransition(async () => {
      moveOptimistic({ id, status });
      const r = await updateLeadStatus(id, status);
      if (r.ok) toast.success(`→ ${t.enums.leadStatus[status as keyof typeof t.enums.leadStatus]}`);
      else toast.error(r.error === "FORBIDDEN" ? t.common.forbidden : t.common.error);
    });
  };

  return (
    <div>
      <PageHeader
        title={t.leads.title}
        subtitle={t.leads.subtitle}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.common.search} className="input h-10 w-56 py-0 pl-9" />
            </div>
            <div className="flex rounded-xl glass p-1">
              {(["board", "list"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={cn("relative flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition", view === v ? "text-white" : "text-muted hover:text-fg")}>
                  {view === v && <motion.span layoutId="lead-view" className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
                  {v === "board" ? <KanbanSquare className="relative h-3.5 w-3.5" /> : <List className="relative h-3.5 w-3.5" />}
                  <span className="relative">{v === "board" ? t.leads.board : t.leads.list}</span>
                </button>
              ))}
            </div>
            <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" />{t.leads.new}</Button>
          </>
        }
      />

      {view === "board" ? (
        <>
          <p className="mb-3 flex items-center gap-2 text-xs text-muted"><AiBadge label={t.ai.badge} /> {t.leads.dragHint}</p>
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
            {LEAD_STATUSES.map((status, ci) => {
              const items = filtered.filter((l) => l.status === status);
              const isOver = overCol === status && dragId;
              return (
                <motion.div
                  key={status}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: ci * 0.06, duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
                  onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
                  onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
                  onDrop={(e) => { e.preventDefault(); drop(status); }}
                  className={cn("flex w-72 shrink-0 flex-col rounded-2xl glass transition-all duration-200", isOver && "ring-2 ring-brand-400/50 bg-brand-500/[0.06] scale-[1.01]")}
                >
                  <div className="flex items-center gap-2 px-4 pb-3 pt-4">
                    <span className={cn("h-2.5 w-2.5 rounded-full bg-gradient-to-br", COLUMN_ACCENT[status])} />
                    <p className="flex-1 text-sm font-semibold">{t.enums.leadStatus[status]}</p>
                    <span className="rounded-full bg-tint/5 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted">{items.length}</span>
                  </div>
                  <div className={cn("mx-4 mb-3 h-0.5 rounded-full bg-gradient-to-r opacity-60", COLUMN_ACCENT[status])} />
                  <div className="flex min-h-32 flex-1 flex-col gap-2.5 px-3 pb-3">
                    <AnimatePresence mode="popLayout">
                      {items.map((l) => <LeadCard key={l.id} lead={l} onDragStart={setDragId} />)}
                    </AnimatePresence>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState title={t.common.empty} hint={t.common.emptyHint} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-medium">{t.ai.score}</th>
                    <th className="px-3 py-3 font-medium">{t.leads.firstName} / {t.leads.lastName}</th>
                    <th className="px-3 py-3 font-medium">{t.leads.vehicle}</th>
                    <th className="px-3 py-3 font-medium">{t.leads.source}</th>
                    <th className="px-3 py-3 font-medium">{t.common.status}</th>
                    <th className="px-3 py-3 font-medium">{t.ai.nextAction}</th>
                    <th className="px-3 py-3 font-medium">{t.common.assignedTo}</th>
                    <th className="px-5 py-3 font-medium">{t.common.createdAt}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l, i) => (
                    <motion.tr
                      key={l.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i * 0.025, 0.5) }}
                      onClick={() => router.push(`/leads/${l.id}`)}
                      className="cursor-pointer border-b border-tint/[0.04] transition hover:bg-tint/[0.03]"
                    >
                      <td className="px-5 py-3"><ScoreRing score={l.score} size={34} /></td>
                      <td className="px-3 py-3"><p className="font-medium">{l.name}</p><p className="text-xs text-muted">{l.email ?? l.phone ?? ""}</p></td>
                      <td className="px-3 py-3 text-fg/80">{l.vehicle ?? "—"}</td>
                      <td className="px-3 py-3"><Badge>{t.enums.leadSource[l.source as keyof typeof t.enums.leadSource]}</Badge></td>
                      <td className="px-3 py-3"><Badge tone={leadStatusTone[l.status]} dot>{t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus]}</Badge></td>
                      <td className={cn("px-3 py-3 text-xs", URGENCY_CLS[l.action.urgency])}>{t.ai.actions[l.action.key as keyof typeof t.ai.actions]}</td>
                      <td className="px-3 py-3">{l.assignedTo ? <span className="flex items-center gap-2"><Avatar name={l.assignedTo} size={24} /><span className="text-xs">{l.assignedTo}</span></span> : "—"}</td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDate(l.createdAt, locale)}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <LeadForm open={formOpen} onOpenChange={setFormOpen} vehicles={vehicles} users={users} onSaved={(id) => (id ? router.push(`/leads/${id}`) : router.refresh())} />
    </div>
  );
}
