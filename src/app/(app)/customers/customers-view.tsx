"use client";

import { Building2, Mail, MapPin, Phone, Plus, Search, ShieldCheck, ShieldOff, User } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, EmptyState, PageHeader } from "@/components/ui/misc";
import { TiltCard } from "@/components/ui/motion";
import { useI18n } from "@/i18n/client";
import { cn, formatEUR } from "@/lib/utils";
import type { Option } from "../leads/lead-form";
import { CustomerForm } from "./customer-form";

type CustomerRow = {
  id: string; name: string; company: string | null; type: string; email: string | null; phone: string | null; city: string | null;
  owner: string | null; deals: number; value: number; consent: boolean; createdAt: string;
};

export function CustomersView({ customers, users, openNew }: { customers: CustomerRow[]; users: Option[]; openNew: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"ALL" | "PRIVATE" | "BUSINESS">("ALL");
  const [formOpen, setFormOpen] = useState(openNew);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => (type === "ALL" || c.type === type) && (!q || [c.name, c.company, c.email, c.city].some((v) => v?.toLowerCase().includes(q))));
  }, [customers, query, type]);

  return (
    <div>
      <PageHeader
        title={t.customers.title}
        subtitle={t.customers.subtitle}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.common.search} className="input h-10 w-56 py-0 pl-9" />
            </div>
            <div className="flex rounded-xl glass p-1">
              {(["ALL", "PRIVATE", "BUSINESS"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setType(v)} className={cn("relative cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition", type === v ? "text-white" : "text-muted hover:text-fg")}>
                  {type === v && <motion.span layoutId="cust-type" className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
                  <span className="relative">{v === "ALL" ? t.common.all : t.enums.customerType[v]}</span>
                </button>
              ))}
            </div>
            <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" />{t.customers.new}</Button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <Card><EmptyState title={t.common.empty} hint={t.common.emptyHint} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} transition={{ delay: (i % 4) * 0.06, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}>
              <TiltCard max={6} className="h-full rounded-2xl">
              <Link href={`/customers/${c.id}`} className="group block h-full">
                <Card glow className="relative h-full overflow-hidden p-5">
                  <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-brand-500/20 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100" />
                  <div className="relative flex items-start gap-3">
                    <Avatar name={c.name} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="flex items-center gap-1 truncate text-xs text-muted">
                        {c.type === "BUSINESS" ? <Building2 className="h-3 w-3" /> : <User className="h-3 w-3" />}
                        {c.company ?? t.enums.customerType[c.type as keyof typeof t.enums.customerType]}
                      </p>
                    </div>
                    <span title={t.customers.consent}>
                      {c.consent ? <ShieldCheck className="h-4 w-4 text-emerald-400" /> : <ShieldOff className="h-4 w-4 text-muted/50" />}
                    </span>
                  </div>
                  <div className="relative mt-4 space-y-1.5 text-xs text-muted">
                    {c.email && <p className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5 shrink-0" />{c.email}</p>}
                    {c.phone && <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0" />{c.phone}</p>}
                    {c.city && <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 shrink-0" />{c.city}</p>}
                  </div>
                  <div className="relative mt-4 flex items-center justify-between border-t border-tint/5 pt-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted">{t.customers.lifetimeValue}</p>
                      <p className={cn("font-display text-lg font-semibold", c.value > 0 ? "text-gradient" : "text-muted")}>{formatEUR(c.value, locale)}</p>
                    </div>
                    <Badge tone={c.deals ? "brand" : "default"}>{c.deals} {t.customers.deals}</Badge>
                  </div>
                </Card>
              </Link>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      )}

      <CustomerForm open={formOpen} onOpenChange={setFormOpen} users={users} onSaved={(id) => (id ? router.push(`/customers/${id}`) : router.refresh())} />
    </div>
  );
}
