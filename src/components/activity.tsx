"use client";

import { Bot, CalendarDays, Mail, MessageCircle, Phone, StickyNote } from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";
import { addActivity } from "@/app/actions/leads";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { formatDate } from "@/lib/utils";

export type ActivityItem = { id: string; type: string; subject: string; body: string | null; user: string | null; createdAt: string };

const ICONS = { CALL: Phone, EMAIL: Mail, MEETING: CalendarDays, NOTE: StickyNote, WHATSAPP: MessageCircle, SYSTEM: Bot };
const COLORS = {
  CALL: "from-emerald-500 to-teal-400",
  EMAIL: "from-[#2f63e6] to-[#10aee8]",
  MEETING: "from-[#0f2a6b] to-[#72b6ff]",
  NOTE: "from-amber-500 to-orange-400",
  WHATSAPP: "from-green-500 to-emerald-400",
  SYSTEM: "from-slate-500 to-slate-400",
};

export function ActivityPanel({ items, target }: { items: ActivityItem[]; target: { leadId?: string; customerId?: string; dealId?: string } }) {
  const { t, locale } = useI18n();
  const { pending, run } = useAction();
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <Card>
      <CardHeader title={t.customers.timeline} icon={<CalendarDays className="h-4 w-4" />} />
      <form
        ref={formRef}
        action={(fd) => run(() => addActivity(fd), { onSuccess: () => formRef.current?.reset() })}
        className="m-5 space-y-2.5 rounded-xl bg-tint/[0.02] p-3 ring-1 ring-tint/5"
      >
        {Object.entries(target).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <div className="flex gap-2">
          <Select name="type" defaultValue="CALL" className="w-40 shrink-0" options={enumOptions(t.enums.activityType, ["CALL", "EMAIL", "MEETING", "WHATSAPP", "NOTE"] as const)} />
          <Input name="subject" required maxLength={200} placeholder={t.leads.addActivity} />
        </div>
        <Textarea name="body" maxLength={4000} placeholder={t.common.notes} className="min-h-[60px]" />
        <div className="flex justify-end"><Button type="submit" size="sm" loading={pending}>{t.common.save}</Button></div>
      </form>
      <ol className="relative mx-5 mb-5 space-y-4 border-l border-tint/10 pl-6">
        {items.map((a, i) => {
          const Icon = ICONS[a.type as keyof typeof ICONS] ?? StickyNote;
          return (
            <motion.li key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.05, 0.4) }} className="relative">
              <span className={`absolute -left-[37px] flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br ring-4 ring-surface ${COLORS[a.type as keyof typeof COLORS] ?? COLORS.NOTE}`}>
                <Icon className="h-3 w-3 text-white" />
              </span>
              <p className="text-sm font-medium">{a.subject}</p>
              {a.body && <p className="mt-0.5 whitespace-pre-line text-xs text-fg/70">{a.body}</p>}
              <p className="mt-1 text-[11px] text-muted">
                {t.enums.activityType[a.type as keyof typeof t.enums.activityType]} · {a.user ?? "System"} · {formatDate(a.createdAt, locale, true)}
              </p>
            </motion.li>
          );
        })}
      </ol>
    </Card>
  );
}
