"use client";

import { ArrowLeft, BrainCircuit, CalendarClock, Car, Mail, Pencil, Phone, Trash2, UserPlus, Wallet, Zap } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { convertLead, deleteLead, updateLeadStatus } from "@/app/actions/leads";
import { ActivityPanel, type ActivityItem } from "@/components/activity";
import { MessageComposer } from "@/components/message-composer";
import { Badge, leadStatusTone, testDriveTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { AiBadge } from "@/components/ui/misc";
import { ScoreRing } from "@/components/ui/score-ring";
import { useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { leadTemperature, type NextAction, type ScoreReason } from "@/lib/ai";
import { LEAD_STATUSES } from "@/lib/constants";
import { cn, formatDate, formatEUR } from "@/lib/utils";
import { LeadForm, type LeadFormValues, type Option } from "../lead-form";

type LeadDetailData = LeadFormValues & {
  createdAt: string;
  assignedTo: string | null;
  customerId: string | null;
  vehicle: { id: string; title: string; listPrice: number; imageUrl: string | null } | null;
};

export function LeadDetail({ lead, ai, activities, testDrives, vehicles, users, canDelete }: {
  lead: LeadDetailData;
  ai: { score: number; reasons: ScoreReason[]; action: NextAction };
  activities: ActivityItem[];
  testDrives: { id: string; at: string; status: string; vehicle: string }[];
  vehicles: Option[];
  users: Option[];
  canDelete: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [editOpen, setEditOpen] = useState(false);
  const temp = leadTemperature(ai.score);
  const maxWeight = Math.max(1, ...ai.reasons.map((r) => Math.abs(r.weight)));

  return (
    <div className="space-y-6">
      <Link href="/leads" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="h-4 w-4" />{t.common.back}</Link>

      <Card glow className="relative overflow-hidden p-6">
        <div className={cn("absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl opacity-40", temp === "hot" ? "bg-orange-500" : temp === "warm" ? "bg-brand-500" : "bg-slate-500")} />
        <div className="relative flex flex-wrap items-center gap-6">
          <ScoreRing score={ai.score} size={84} stroke={6} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{lead.firstName} {lead.lastName}</h1>
              <Badge tone={leadStatusTone[lead.status]} dot>{t.enums.leadStatus[lead.status as keyof typeof t.enums.leadStatus]}</Badge>
              <Badge tone={temp === "hot" ? "red" : temp === "warm" ? "brand" : "default"}>{t.ai[temp]}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              {lead.email && <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 hover:text-fg"><Mail className="h-3.5 w-3.5" />{lead.email}</a>}
              {lead.phone && <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 hover:text-fg"><Phone className="h-3.5 w-3.5" />{lead.phone}</a>}
              <span>{t.enums.leadSource[lead.source as keyof typeof t.enums.leadSource]} · {formatDate(lead.createdAt, locale)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {lead.customerId ? (
              <Button asChild variant="secondary"><Link href={`/customers/${lead.customerId}`}><UserPlus className="h-4 w-4" />{t.leads.converted}</Link></Button>
            ) : (
              <Button variant="secondary" loading={pending} onClick={() => run(() => convertLead(lead.id), { onSuccess: (cid) => cid && router.push(`/customers/${cid}`) })}><UserPlus className="h-4 w-4" />{t.leads.convert}</Button>
            )}
            <MessageComposer target={{ type: "lead", id: lead.id }} />
            <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" />{t.common.edit}</Button>
            {canDelete && (
              <Button variant="danger" size="icon" title={t.common.delete} onClick={() => confirm(t.common.deleteConfirm) && run(() => deleteLead(lead.id), { success: t.common.deleted, onSuccess: () => router.push("/leads") })}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap gap-1.5">
          {LEAD_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={pending}
              onClick={() => s !== lead.status && run(() => updateLeadStatus(lead.id, s), { success: `→ ${t.enums.leadStatus[s]}` })}
              className={cn(
                "relative cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                s === lead.status ? "text-white" : "text-muted hover:bg-tint/5 hover:text-fg",
              )}
            >
              {s === lead.status && <motion.span layoutId="lead-stage" className="absolute inset-0 rounded-full bg-gradient-to-r from-brand-600 to-brand-cyan" />}
              <span className="relative">{t.enums.leadStatus[s]}</span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card glow className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-px shimmer" />
            <CardHeader title={t.ai.nextAction} icon={<BrainCircuit className="h-4 w-4" />} action={<AiBadge label={t.ai.badge} />} />
            <div className="p-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn(
                  "flex items-center gap-4 rounded-2xl bg-gradient-to-r p-4 ring-1 ring-inset",
                  ai.action.urgency === "high" ? "from-orange-500/20 to-pink-500/10 ring-orange-400/25" : "from-brand-500/20 to-cyan-glow/10 ring-brand-400/25",
                )}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-cyan shadow-lg shadow-brand-500/30"><Zap className="h-5 w-5 text-white" /></div>
                <p className="flex-1 text-[15px] font-medium">{t.ai.actions[ai.action.key as keyof typeof t.ai.actions]}</p>
                <div className="flex gap-2">
                  {lead.phone && <Button asChild size="sm"><a href={`tel:${lead.phone}`}><Phone className="h-3.5 w-3.5" /></a></Button>}
                  {lead.email && <Button asChild size="sm" variant="secondary"><a href={`mailto:${lead.email}`}><Mail className="h-3.5 w-3.5" /></a></Button>}
                </div>
              </motion.div>

              <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wider text-muted">{t.ai.why}</p>
              <div className="space-y-2.5">
                {ai.reasons.map((r, i) => (
                  <div key={r.key} className="flex items-center gap-3 text-sm">
                    <span className="w-52 shrink-0 truncate text-fg/80">{t.ai.reasons[r.key as keyof typeof t.ai.reasons]}</span>
                    <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-tint/5">
                      <motion.div
                        className={cn("absolute inset-y-0 left-0 rounded-full bg-gradient-to-r", r.weight >= 0 ? "from-brand-500 to-cyan-glow" : "from-rose-500 to-orange-400")}
                        initial={{ width: 0 }}
                        animate={{ width: `${(Math.abs(r.weight) / maxWeight) * 100}%` }}
                        transition={{ delay: 0.2 + i * 0.07, duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
                      />
                    </div>
                    <span className={cn("w-10 text-right text-xs font-semibold tabular-nums", r.weight >= 0 ? "text-emerald-300" : "text-rose-300")}>{r.weight > 0 ? "+" : ""}{r.weight}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <ActivityPanel items={activities} target={{ leadId: lead.id }} />
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t.common.details} icon={<Wallet className="h-4 w-4" />} />
            <dl className="space-y-3 p-5 text-sm">
              {[
                [t.leads.budget, lead.budget ? formatEUR(lead.budget, locale) : "—"],
                [t.common.assignedTo, lead.assignedTo ?? t.common.unassigned],
                [t.leads.nextFollowUp, formatDate(lead.nextFollowUp, locale, true)],
                ...(lead.lostReason ? [[t.leads.lostReason, lead.lostReason]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
              {lead.interest && <p className="rounded-xl bg-tint/[0.03] p-3 text-xs leading-relaxed text-fg/80 ring-1 ring-tint/5">{lead.interest}</p>}
            </dl>
          </Card>

          {lead.vehicle && (
            <Card className="overflow-hidden">
              <CardHeader title={t.leads.vehicle} icon={<Car className="h-4 w-4" />} />
              <Link href={`/vehicles/${lead.vehicle.id}`} className="group m-5 block rounded-xl bg-tint/[0.03] p-4 ring-1 ring-tint/5 transition hover:ring-brand-400/30">
                <p className="font-medium">{lead.vehicle.title}</p>
                <p className="mt-1 font-display text-xl font-semibold text-gradient">{formatEUR(lead.vehicle.listPrice, locale)}</p>
                {lead.budget && (
                  <div className="mt-3">
                    <div className="h-1.5 overflow-hidden rounded-full bg-tint/5">
                      <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-glow" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (lead.budget / lead.vehicle.listPrice) * 100)}%` }} transition={{ duration: 1.2 }} />
                    </div>
                    <p className="mt-1 text-[11px] text-muted">{t.leads.budget}: {Math.round((lead.budget / lead.vehicle.listPrice) * 100)}%</p>
                  </div>
                )}
              </Link>
            </Card>
          )}

          <Card>
            <CardHeader title={t.nav.testDrives} icon={<CalendarClock className="h-4 w-4" />} action={<Link href={`/test-drives?new=1&lead=${lead.id}`} className="text-xs text-brand-300 hover:underline">+ {t.testDrives.new}</Link>} />
            <ul className="space-y-2 p-5">
              {testDrives.length === 0 && <li className="text-sm text-muted">{t.common.empty}</li>}
              {testDrives.map((d) => (
                <li key={d.id} className="flex items-center justify-between rounded-lg bg-tint/[0.03] px-3 py-2 text-sm">
                  <span><span className="font-medium">{d.vehicle}</span><span className="block text-xs text-muted">{formatDate(d.at, locale, true)}</span></span>
                  <Badge tone={testDriveTone[d.status]}>{t.enums.testDriveStatus[d.status as keyof typeof t.enums.testDriveStatus]}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <LeadForm open={editOpen} onOpenChange={setEditOpen} lead={lead} vehicles={vehicles} users={users} onSaved={() => router.refresh()} />
    </div>
  );
}
