"use client";

import { CalendarClock, Check, Clock, IdCard, Phone, Plus, ShieldCheck, Star, Trash2, UserRound } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createTestDrive, deleteTestDrive, updateTestDrive } from "@/app/actions/test-drives";
import { MessageComposer } from "@/components/message-composer";
import { VehicleVisual } from "@/components/vehicle-visual";
import { Badge, testDriveTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea, toDateInput } from "@/components/ui/form";
import { Avatar, EmptyState, PageHeader } from "@/components/ui/misc";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { TEST_DRIVE_STATUSES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Option } from "../leads/lead-form";

type Drive = {
  id: string; at: string; durationMin: number; status: string; licenseChecked: boolean; consentSigned: boolean; rating: number | null; feedback: string | null;
  vehicle: { id: string; title: string; make: string; model: string }; person: string; personHref: string | null; phone: string | null; salesperson: string | null;
};

function nextSlot() {
  const d = new Date(Date.now() + 3_600_000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return d;
}

export function TestDrivesView({ drives, vehicles, people, users, initial, canEdit, canDelete }: {
  drives: Drive[]; vehicles: Option[]; people: Option[]; users: Option[];
  initial: { open: boolean; lead: string | null; vehicle: string | null }; canEdit: boolean; canDelete: boolean;
}) {
  const { t, locale } = useI18n();
  const { pending, run } = useAction();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [createOpen, setCreateOpen] = useState(initial.open && canEdit);
  const [editing, setEditing] = useState<Drive | null>(null);
  const tag = locale === "en" ? "en-GB" : "de-DE";

  const groups = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const list = drives.filter((d) => (tab === "upcoming" ? new Date(d.at) >= now && d.status === "SCHEDULED" : new Date(d.at) < now || d.status !== "SCHEDULED"));
    if (tab === "past") list.reverse();
    const map = new Map<string, Drive[]>();
    for (const d of list) {
      const key = new Date(d.at).toDateString();
      map.set(key, [...(map.get(key) ?? []), d]);
    }
    return [...map.entries()];
  }, [drives, tab]);

  const submitCreate = (fd: FormData) =>
    run(() => createTestDrive(fd), { onSuccess: () => setCreateOpen(false) });

  return (
    <div>
      <PageHeader
        title={t.testDrives.title}
        subtitle={t.testDrives.subtitle}
        actions={
          <>
            <div className="flex rounded-xl glass p-1">
              {(["upcoming", "past"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setTab(v)} className={cn("relative cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition", tab === v ? "text-white" : "text-muted hover:text-fg")}>
                  {tab === v && <motion.span layoutId="td-tab" className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
                  <span className="relative">{t.testDrives[v]}</span>
                </button>
              ))}
            </div>
            {canEdit && <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />{t.testDrives.new}</Button>}
          </>
        }
      />

      {groups.length === 0 ? (
        <Card><EmptyState title={t.common.empty} hint={t.common.emptyHint} /></Card>
      ) : (
        <div className="space-y-8">
          {groups.map(([day, items], gi) => {
            const date = new Date(items[0]!.at);
            const isToday = date.toDateString() === new Date().toDateString();
            return (
              <motion.section key={day} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.06 }}>
                <div className="mb-3 flex items-center gap-3">
                  <div className={cn("flex h-12 w-12 flex-col items-center justify-center rounded-xl", isToday ? "bg-gradient-to-br from-brand-500 to-brand-cyan text-white shadow-lg shadow-brand-500/30" : "glass")}>
                    <span className="text-[10px] font-semibold uppercase leading-none">{new Intl.DateTimeFormat(tag, { month: "short" }).format(date)}</span>
                    <span className="text-lg font-bold leading-none">{date.getDate()}</span>
                  </div>
                  <div>
                    <p className="font-semibold">{isToday ? t.common.today : new Intl.DateTimeFormat(tag, { weekday: "long" }).format(date)}</p>
                    <p className="text-xs text-muted">{items.length} × {t.nav.testDrives}</p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {items.map((d, i) => (
                    <motion.div key={d.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: gi * 0.06 + i * 0.05 }} whileHover={{ y: -3 }}>
                      <Card glow className="flex h-full overflow-hidden">
                        <VehicleVisual make={d.vehicle.make} model={d.vehicle.model} className="w-32 shrink-0" />
                        <div className="flex min-w-0 flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-300 tabular-nums">
                              <Clock className="h-3.5 w-3.5" />
                              {new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit" }).format(new Date(d.at))} · {d.durationMin} min
                            </p>
                            <Badge tone={testDriveTone[d.status]}>{t.enums.testDriveStatus[d.status as keyof typeof t.enums.testDriveStatus]}</Badge>
                          </div>
                          <Link href={`/vehicles/${d.vehicle.id}`} className="mt-1 truncate font-medium hover:underline">{d.vehicle.title}</Link>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                            <UserRound className="h-3.5 w-3.5" />
                            {d.personHref ? <Link href={d.personHref} className="hover:text-fg hover:underline">{d.person}</Link> : d.person}
                            {d.phone && <a href={`tel:${d.phone}`} className="ml-1 hover:text-fg"><Phone className="h-3 w-3" /></a>}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <Badge tone={d.licenseChecked ? "green" : "amber"}><IdCard className="h-3 w-3" />{d.licenseChecked ? "✓" : "!"}</Badge>
                            <Badge tone={d.consentSigned ? "green" : "amber"}><ShieldCheck className="h-3 w-3" />{d.consentSigned ? "✓" : "!"}</Badge>
                            {d.rating && <Badge tone="amber">{"★".repeat(d.rating)}</Badge>}
                          </div>
                          {d.feedback && <p className="mt-2 line-clamp-2 text-xs italic text-fg/70">“{d.feedback}”</p>}
                          <div className="mt-auto flex items-center justify-between pt-3">
                            {d.salesperson ? <Avatar name={d.salesperson} size={24} /> : <span />}
                            <div className="flex gap-1">
                              <MessageComposer target={{ type: "testDrive", id: d.id }} compact />
                              {canEdit && <Button size="sm" variant="secondary" onClick={() => setEditing(d)}><Check className="h-3.5 w-3.5" />{d.status === "SCHEDULED" ? t.testDrives.complete : t.common.edit}</Button>}
                              {canDelete && (
                                <Button size="sm" variant="ghost" title={t.common.delete} onClick={() => confirm(t.common.deleteConfirm) && run(() => deleteTestDrive(d.id), { success: t.common.deleted })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </motion.section>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title={t.testDrives.new}>
        <form action={submitCreate} className="grid gap-4 sm:grid-cols-2">
          <Field label={t.deals.vehicle} className="sm:col-span-2"><Select name="vehicleId" required defaultValue={initial.vehicle ?? ""} placeholder="—" options={vehicles} /></Field>
          <Field label={t.testDrives.customerOrLead} className="sm:col-span-2"><Select name="person" required defaultValue={initial.lead ? `lead:${initial.lead}` : ""} placeholder="—" options={people} /></Field>
          <Field label={t.testDrives.scheduledAt}><Input name="scheduledAt" type="datetime-local" required defaultValue={toDateInput(nextSlot(), true)} /></Field>
          <Field label={t.testDrives.duration}><Input name="durationMin" type="number" min={15} max={240} step={15} defaultValue={30} /></Field>
          <Field label={t.deals.salesperson} className="sm:col-span-2"><Select name="salespersonId" defaultValue="" placeholder="—" options={users} /></Field>
          <Checkbox name="licenseChecked" label={t.testDrives.licenseChecked} />
          <Checkbox name="consentSigned" label={t.testDrives.consentSigned} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={pending}><CalendarClock className="h-4 w-4" />{t.common.create}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.vehicle.title ?? ""} description={editing?.person}>
        {editing && <CompleteForm drive={editing} pending={pending} onSubmit={(fd) => run(() => updateTestDrive(editing.id, fd), { onSuccess: () => setEditing(null) })} />}
      </Dialog>
    </div>
  );
}

function CompleteForm({ drive, pending, onSubmit }: { drive: Drive; pending: boolean; onSubmit: (fd: FormData) => void }) {
  const { t } = useI18n();
  const [rating, setRating] = useState(drive.rating ?? 0);
  return (
    <form action={onSubmit} className="space-y-4">
      <Field label={t.common.status}>
        <Select name="status" defaultValue={drive.status === "SCHEDULED" ? "COMPLETED" : drive.status} options={enumOptions(t.enums.testDriveStatus, TEST_DRIVE_STATUSES)} />
      </Field>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="licenseChecked" label={t.testDrives.licenseChecked} defaultChecked={drive.licenseChecked} />
        <Checkbox name="consentSigned" label={t.testDrives.consentSigned} defaultChecked={drive.consentSigned} />
      </div>
      <div>
        <span className="label">{t.testDrives.rating}</span>
        <input type="hidden" name="rating" value={rating || ""} />
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button key={n} type="button" whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }} onClick={() => setRating(n)} className="cursor-pointer p-0.5">
              <Star className={cn("h-7 w-7 transition", n <= rating ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgb(251_191_36/0.6)]" : "text-tint/20")} />
            </motion.button>
          ))}
        </div>
      </div>
      <Field label={t.testDrives.feedback}><Textarea name="feedback" maxLength={2000} defaultValue={drive.feedback ?? ""} /></Field>
      <div className="flex justify-end"><Button type="submit" loading={pending}>{t.common.save}</Button></div>
    </form>
  );
}
