"use client";

import { Crown, Mail, Plus, Trophy } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { createUser, setUserActive, setUserRole } from "@/app/actions/team";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Avatar, PageHeader } from "@/components/ui/misc";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { ROLES } from "@/lib/constants";
import { cn, formatEUR } from "@/lib/utils";

type Member = { id: string; name: string; email: string; role: string; active: boolean; wonDeals: number; revenue: number; openLeads: number };

const ROLE_TONE = { OWNER: "violet", MANAGER: "brand", SALES: "cyan", ACCOUNTING: "amber" } as const;

export function TeamView({ users, me }: { users: Member[]; me: { id: string; role: string } }) {
  const { t, locale } = useI18n();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const top = Math.max(1, ...users.map((u) => u.revenue));
  const roleOptions = enumOptions(t.enums.role, ROLES).filter((o) => me.role === "OWNER" || o.value !== "OWNER");

  return (
    <div>
      <PageHeader title={t.team.title} subtitle={t.team.subtitle} actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t.team.new}</Button>} />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {users.map((u, i) => {
          const isTop = u.revenue === top && u.revenue > 0;
          const editable = u.id !== me.id && (me.role === "OWNER" || u.role !== "OWNER");
          return (
            <motion.div key={u.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <Card glow className={cn("relative h-full overflow-hidden p-5", !u.active && "opacity-50")}>
                {isTop && <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-400/25 blur-3xl" />}
                <div className="relative flex items-start gap-3">
                  <Avatar name={u.name} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-medium">{u.name}{u.role === "OWNER" && <Crown className="h-3.5 w-3.5 text-brand-300" />}{isTop && <Trophy className="h-3.5 w-3.5 text-amber-300" />}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-muted"><Mail className="h-3 w-3" />{u.email}</p>
                  </div>
                  <Badge tone={ROLE_TONE[u.role as keyof typeof ROLE_TONE]}>{t.enums.role[u.role as keyof typeof t.enums.role]}</Badge>
                </div>
                <div className="relative mt-5 grid grid-cols-3 gap-2 text-center">
                  {[
                    [t.team.performance, u.wonDeals],
                    [t.dashboard.openLeads, u.openLeads],
                    ["€", formatEUR(u.revenue, locale)],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded-xl bg-tint/[0.03] px-2 py-2.5 ring-1 ring-tint/5">
                      <p className="truncate text-sm font-semibold tabular-nums">{v}</p>
                      <p className="truncate text-[10px] text-muted">{k}</p>
                    </div>
                  ))}
                </div>
                <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-tint/5">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-amber-400 via-brand-500 to-brand-cyan" initial={{ width: 0 }} animate={{ width: `${(u.revenue / top) * 100}%` }} transition={{ delay: 0.3 + i * 0.06, duration: 1.1 }} />
                </div>
                {editable && (
                  <div className="relative mt-4 flex items-center gap-2 border-t border-tint/5 pt-4">
                    {me.role === "OWNER" && (
                      <select defaultValue={u.role} disabled={pending} onChange={(e) => run(() => setUserRole(u.id, e.target.value))} className="input select-arrow h-8 flex-1 py-0 pr-8 text-xs">
                        {roleOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    )}
                    <Button size="sm" variant={u.active ? "danger" : "secondary"} loading={pending} onClick={() => run(() => setUserActive(u.id, !u.active))} className="ml-auto">
                      {u.active ? t.team.deactivate : t.team.activate}
                    </Button>
                  </div>
                )}
              </Card>
            </motion.div>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={setOpen} title={t.team.new}>
        <form action={(fd) => run(() => createUser(fd), { onSuccess: () => setOpen(false) })} className="space-y-4">
          <Field label={t.team.name}><Input name="name" required minLength={2} maxLength={100} /></Field>
          <Field label={t.leads.email}><Input name="email" type="email" required maxLength={200} autoComplete="off" /></Field>
          <Field label={t.team.role}><Select name="role" defaultValue="SALES" options={roleOptions} /></Field>
          <Field label={t.team.password} hint={t.team.passwordHint}><Input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={pending}>{t.common.create}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
