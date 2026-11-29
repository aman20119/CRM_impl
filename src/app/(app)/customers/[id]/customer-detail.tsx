"use client";

import { ArrowLeft, Building2, Download, Handshake, Mail, MapPin, Pencil, Phone, ShieldCheck, Trash2, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteCustomer } from "@/app/actions/customers";
import { ActivityPanel, type ActivityItem } from "@/components/activity";
import { MessageComposer } from "@/components/message-composer";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Badge, dealStageTone, leadStatusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
import { useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { cn, formatDate, formatEUR } from "@/lib/utils";
import type { Option } from "../../leads/lead-form";
import { CustomerForm, type CustomerFormValues } from "../customer-form";

export function CustomerDetail({ customer, deals, leads, activities, users, isAdmin }: {
  customer: CustomerFormValues & { owner: string | null; consentAt: string | null; createdAt: string };
  deals: { id: string; number: string; stage: string; value: number; vehicle: string; createdAt: string }[];
  leads: { id: string; status: string; score: number }[];
  activities: ActivityItem[];
  users: Option[];
  isAdmin: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { run } = useAction();
  const [editOpen, setEditOpen] = useState(false);
  const name = `${customer.firstName} ${customer.lastName}`;
  const ltv = deals.filter((d) => d.stage === "WON" || d.stage === "DELIVERED").reduce((s, d) => s + d.value, 0);
  const consents = [
    [t.customers.consentEmail, customer.consentEmail],
    [t.customers.consentPhone, customer.consentPhone],
    [t.customers.consentWhatsapp, customer.consentWhatsapp],
  ] as const;

  return (
    <div className="space-y-6">
      <Link href="/customers" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="h-4 w-4" />{t.common.back}</Link>

      <Card glow className="relative overflow-hidden p-6">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={name} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                {customer.salutation ? `${t.enums.salutation[customer.salutation as keyof typeof t.enums.salutation]} ` : ""}{name}
              </h1>
              <Badge tone={customer.type === "BUSINESS" ? "violet" : "cyan"}>{t.enums.customerType[customer.type as keyof typeof t.enums.customerType]}</Badge>
            </div>
            {customer.company && <p className="mt-1 flex items-center gap-1.5 text-sm text-fg/80"><Building2 className="h-3.5 w-3.5" />{customer.company}{customer.vatId ? ` · ${customer.vatId}` : ""}</p>}
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              {customer.email && <a href={`mailto:${customer.email}`} className="flex items-center gap-1.5 hover:text-fg"><Mail className="h-3.5 w-3.5" />{customer.email}</a>}
              {customer.phone && <a href={`tel:${customer.phone}`} className="flex items-center gap-1.5 hover:text-fg"><Phone className="h-3.5 w-3.5" />{customer.phone}</a>}
              {customer.city && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{[customer.street, `${customer.zip ?? ""} ${customer.city}`].filter(Boolean).join(", ")}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <MessageComposer target={{ type: "customer", id: customer.id }} />
            <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" />{t.common.edit}</Button>
            {isAdmin && (
              <>
                <Button asChild variant="secondary"><a href={`/api/customers/${customer.id}/export`}><Download className="h-4 w-4" />{t.customers.exportData}</a></Button>
                <Button variant="danger" size="icon" title={t.common.delete} onClick={() => confirm(t.common.deleteConfirm) && run(() => deleteCustomer(customer.id), { success: t.common.deleted, onSuccess: () => router.push("/customers") })}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t.customers.deals} icon={<Handshake className="h-4 w-4" />} action={<Link href={`/deals?new=1&customer=${customer.id}`} className="text-xs text-brand-300 hover:underline">+ {t.deals.new}</Link>} />
            <ul className="space-y-2 p-5">
              {deals.length === 0 && <li className="text-sm text-muted">{t.common.empty}</li>}
              {deals.map((d) => (
                <li key={d.id}>
                  <Link href={`/deals/${d.id}`} className="flex items-center gap-4 rounded-xl bg-tint/[0.03] px-4 py-3 ring-1 ring-tint/5 transition hover:ring-brand-400/30">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.vehicle}</p>
                      <p className="text-xs text-muted">{d.number} · {formatDate(d.createdAt, locale)}</p>
                    </div>
                    <p className="font-semibold tabular-nums">{formatEUR(d.value, locale)}</p>
                    <Badge tone={dealStageTone[d.stage]} dot>{t.enums.dealStage[d.stage as keyof typeof t.enums.dealStage]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <ActivityPanel items={activities} target={{ customerId: customer.id }} />
        </div>

        <div className="space-y-6">
          <Card glow className="relative overflow-hidden p-5">
            <div className="absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-cyan-glow/20 blur-3xl" />
            <p className="flex items-center gap-2 text-xs font-medium text-muted"><TrendingUp className="h-4 w-4 text-emerald-400" />{t.customers.lifetimeValue}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-gradient"><AnimatedNumber value={ltv} format="eur" /></p>
            <p className="mt-1 text-xs text-muted">{deals.length} {t.customers.deals} · {t.common.createdAt} {formatDate(customer.createdAt, locale)}</p>
          </Card>

          <Card>
            <CardHeader title={t.customers.consent} icon={<ShieldCheck className="h-4 w-4" />} />
            <ul className="space-y-2.5 p-5 text-sm">
              {consents.map(([label, ok]) => (
                <li key={label} className="flex items-center justify-between">
                  <span className="text-fg/80">{label}</span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", ok ? "bg-emerald-500/15 text-emerald-300" : "bg-tint/5 text-muted")}>{ok ? "✓" : "—"}</span>
                </li>
              ))}
              <li className="border-t border-tint/5 pt-2.5 text-xs text-muted">{t.customers.consentAt}: {formatDate(customer.consentAt, locale)}</li>
            </ul>
          </Card>

          <Card>
            <CardHeader title={t.common.details} />
            <dl className="space-y-3 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">{t.common.assignedTo}</dt><dd className="font-medium">{customer.owner ?? t.common.unassigned}</dd></div>
              {leads.map((l) => (
                <div key={l.id} className="flex items-center justify-between">
                  <dt className="text-muted">Lead</dt>
                  <dd><Link href={`/leads/${l.id}`}><Badge tone={leadStatusTone[l.status]}>{t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus]} · {l.score}</Badge></Link></dd>
                </div>
              ))}
              {customer.notes && <p className="whitespace-pre-line rounded-xl bg-tint/[0.03] p-3 text-xs leading-relaxed text-fg/80 ring-1 ring-tint/5">{customer.notes}</p>}
            </dl>
          </Card>
        </div>
      </div>

      <CustomerForm open={editOpen} onOpenChange={setEditOpen} customer={customer} users={users} onSaved={() => router.refresh()} />
    </div>
  );
}
