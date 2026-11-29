"use client";

import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock, ExternalLink, Link2, MapPin, Plus, RefreshCw, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createCalendarEvent, deleteCalendarEvent, moveCalendarEvent, syncCalendarsNow, updateCalendarEvent } from "@/app/actions/calendar";
import { rescheduleTestDrive } from "@/app/actions/test-drives";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea, toDateInput } from "@/components/ui/form";
import { Avatar, PageHeader } from "@/components/ui/misc";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import type { CalendarItem } from "@/lib/calendar/items";
import { addDays, itemRange, layoutColumns, overlapsDay, parseYmd, sameDay, startOfDay, viewRange, ymd, type CalendarView } from "@/lib/calendar/view";
import { CALENDAR_EVENT_TYPES, CALENDAR_ITEM_KINDS, type CalendarItemKind, type CalendarProviderId } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import type { Option } from "../leads/lead-form";

const EASE = [0.2, 0.7, 0.2, 1] as const;
const HOUR_START = 7;
const HOUR_END = 21;
const HOUR_PX = 56;

const KIND_STYLE: Record<CalendarItemKind, { chip: string; dot: string; bar: string }> = {
  EVENT: { chip: "bg-brand-500/12 text-brand-300 ring-brand-400/30", dot: "bg-brand-500", bar: "from-brand-500 to-brand-cyan" },
  EXTERNAL: { chip: "bg-tint/[0.07] text-fg/80 ring-tint/15", dot: "bg-slate-400", bar: "from-slate-400 to-slate-500" },
  TEST_DRIVE: { chip: "bg-cyan-500/12 text-cyan-300 ring-cyan-400/30", dot: "bg-cyan-500", bar: "from-cyan-400 to-brand-cyan" },
  DELIVERY: { chip: "bg-emerald-500/12 text-emerald-300 ring-emerald-400/30", dot: "bg-emerald-500", bar: "from-emerald-400 to-emerald-600" },
  FOLLOW_UP: { chip: "bg-amber-500/12 text-amber-300 ring-amber-400/30", dot: "bg-amber-500", bar: "from-amber-400 to-orange-500" },
  TASK: { chip: "bg-violet-500/12 text-violet-300 ring-violet-400/30", dot: "bg-violet-500", bar: "from-violet-400 to-violet-600" },
  INSPECTION: { chip: "bg-rose-500/12 text-rose-300 ring-rose-400/30", dot: "bg-rose-500", bar: "from-rose-400 to-rose-600" },
};

type Connection = { provider: CalendarProviderId; status: string; lastSyncAt: string | null };
type DialogState = { mode: "create"; start: Date; allDay: boolean } | { mode: "edit"; item: CalendarItem } | null;
type Placed = CalendarItem & { s: Date; e: Date };

export function CalendarViewClient(props: {
  view: CalendarView; scope: "mine" | "all"; date: string; items: CalendarItem[]; currentUserId: string;
  canManage: boolean; canDrive: boolean; connections: Connection[]; integrationAvailable: boolean;
  vehicles: Option[]; people: Option[]; users: Option[];
}) {
  const { view, scope, date, items, connections } = props;
  const { t, locale } = useI18n();
  const tag = locale === "en" ? "en-GB" : "de-DE";
  const router = useRouter();
  const [navPending, startNav] = useTransition();
  const { pending, run } = useAction();
  const [hidden, setHidden] = useState<Set<CalendarItemKind>>(new Set());
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);
  // Optimistic positions after drag & drop; discarded automatically when fresh items arrive from the server.
  const [moved, setMoved] = useState<{ src: CalendarItem[]; map: Record<string, { start: string; end: string }> }>({ src: items, map: {} });

  const anchor = parseYmd(date);
  const range = viewRange(view, anchor);

  const placed: Placed[] = useMemo(() => {
    const overrides = moved.src === items ? moved.map : {};
    return items
      .filter((i) => !hidden.has(i.kind))
      .map((i) => {
        const merged = overrides[i.key] ? { ...i, ...overrides[i.key] } : i;
        const r = itemRange(merged);
        return { ...merged, s: r.start, e: r.end };
      });
  }, [items, hidden, moved]);

  const go = (patch: Partial<{ view: CalendarView; date: string; scope: string }>, dir = 0) => {
    setDirection(dir || 1);
    const params = new URLSearchParams({ view, date, scope, ...patch });
    startNav(() => router.push(`/calendar?${params}`));
  };

  const open = (item: CalendarItem) => {
    if (item.event) setDialog({ mode: "edit", item });
    else if (item.href) router.push(item.href);
  };

  const drop = (item: Placed, newStart: Date) => {
    setDragKey(null);
    if (sameDay(newStart, item.s) && (item.allDay || newStart.getTime() === item.s.getTime())) return;
    const duration = item.e.getTime() - item.s.getTime();
    const iso = item.allDay ? `${ymd(newStart)}T00:00:00.000Z` : newStart.toISOString();
    const end = item.allDay ? new Date(new Date(iso).getTime() + duration).toISOString() : new Date(newStart.getTime() + duration).toISOString();
    setMoved((m) => ({ src: items, map: { ...(m.src === items ? m.map : {}), [item.key]: { start: iso, end } } }));
    const [kind, id] = item.key.split(":") as [string, string];
    run(() => (kind === "TEST_DRIVE" ? rescheduleTestDrive(id, iso) : moveCalendarEvent(id, iso)), {
      onSuccess: () => router.refresh(),
    });
  };

  const periodLabel = view === "month"
    ? new Intl.DateTimeFormat(tag, { month: "long", year: "numeric" }).format(anchor)
    : `${new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" }).format(range.from)} – ${new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric" }).format(addDays(range.to, -1))}`;

  const ctx: ViewCtx = { placed, tag, t, open, dragKey, setDragKey, drop, canDrag: (i) => i.movable, onCreate: (start, allDay) => setDialog({ mode: "create", start, allDay }) };

  return (
    <div>
      <PageHeader
        title={t.calendar.title}
        subtitle={t.calendar.subtitle}
        actions={
          <>
            <Segmented value={view} options={(["month", "week", "agenda"] as const).map((v) => ({ value: v, label: t.calendar[v] }))} onChange={(v) => go({ view: v })} id="cal-view" />
            <Segmented value={scope} options={[{ value: "mine", label: t.calendar.mine }, { value: "all", label: t.calendar.everyone }]} onChange={(v) => go({ scope: v })} id="cal-scope" />
            <Button onClick={() => setDialog({ mode: "create", start: defaultStart(anchor), allDay: false })}><Plus className="h-4 w-4" />{t.calendar.newEvent}</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="secondary" title={t.calendar.prev} onClick={() => go({ date: ymd(range.prev) }, -1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => go({ date: ymd(new Date()) })}>{t.common.today}</Button>
          <Button size="icon" variant="secondary" title={t.calendar.next} onClick={() => go({ date: ymd(range.next) }, 1)}><ChevronRight className="h-4 w-4" /></Button>
          <h2 className="ml-2 font-display text-xl font-semibold capitalize tracking-tight">{periodLabel}</h2>
          {navPending && <RefreshCw className="h-4 w-4 animate-spin text-brand-300" />}
        </div>
        <SyncStatus connections={connections} integrationAvailable={props.integrationAvailable} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.calendar.filters}</span>
        {CALENDAR_ITEM_KINDS.map((k) => {
          const off = hidden.has(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => setHidden((h) => { const n = new Set(h); if (off) n.delete(k); else n.add(k); return n; })}
              className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition", off ? "text-muted/60 ring-border line-through" : KIND_STYLE[k].chip)}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", off ? "bg-muted/40" : KIND_STYLE[k].dot)} />
              {t.calendar.kinds[k]}
            </button>
          );
        })}
        {(view !== "agenda") && <span className="ml-auto hidden text-[11px] text-muted md:inline">{t.calendar.dragHint}</span>}
      </div>

      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={`${view}-${ymd(range.from)}`}
          custom={direction}
          initial={{ opacity: 0, x: direction * 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction * -28 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {view === "month" && <MonthView ctx={ctx} from={range.from} month={anchor.getMonth()} onMore={(d) => go({ view: "week", date: ymd(d) })} />}
          {view === "week" && <WeekView ctx={ctx} from={range.from} />}
          {view === "agenda" && <AgendaView ctx={ctx} from={range.from} to={range.to} />}
        </motion.div>
      </AnimatePresence>

      <EventDialog
        state={dialog}
        onClose={() => setDialog(null)}
        pending={pending}
        canManage={props.canManage}
        currentUserId={props.currentUserId}
        vehicles={props.vehicles}
        people={props.people}
        users={props.users}
        onSubmit={(fd) => {
          if (!dialog) return;
          run(() => (dialog.mode === "edit" ? updateCalendarEvent(dialog.item.event!.id, fd) : createCalendarEvent(fd)), {
            onSuccess: () => { setDialog(null); router.refresh(); },
          });
        }}
        onDelete={(id) => confirm(t.common.deleteConfirm) && run(() => deleteCalendarEvent(id), { success: t.common.deleted, onSuccess: () => { setDialog(null); router.refresh(); } })}
      />
    </div>
  );
}

type ViewCtx = {
  placed: Placed[];
  tag: string;
  t: ReturnType<typeof useI18n>["t"];
  open: (i: CalendarItem) => void;
  dragKey: string | null;
  setDragKey: (k: string | null) => void;
  drop: (item: Placed, start: Date) => void;
  canDrag: (i: CalendarItem) => boolean;
  onCreate: (start: Date, allDay: boolean) => void;
};

function defaultStart(day: Date) {
  const now = new Date();
  if (sameDay(day, now)) {
    const d = new Date(now.getTime() + 3_600_000);
    d.setMinutes(0, 0, 0);
    return d;
  }
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0);
}

const timeFmt = (tag: string, d: Date) => new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit" }).format(d);

function Segmented<V extends string>({ value, options, onChange, id }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; id: string }) {
  return (
    <div className="flex rounded-xl glass p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={cn("relative cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition", value === o.value ? "text-white" : "text-muted hover:text-fg")}>
          {value === o.value && <motion.span layoutId={id} className="absolute inset-0 rounded-lg bg-q shadow-[0_8px_26px_#2f63e640]" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function SyncStatus({ connections, integrationAvailable }: { connections: Connection[]; integrationAvailable: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  if (!connections.length) {
    return (
      <Link href="/settings" className={cn("inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium glass transition hover:text-brand-300", !integrationAvailable && "text-muted")}>
        <Link2 className="h-3.5 w-3.5" />{t.calendar.connect}
      </Link>
    );
  }
  const failing = connections.some((c) => c.status !== "OK");
  const last = connections.map((c) => c.lastSyncAt).filter(Boolean).sort().at(-1);
  const names = connections.map((c) => (c.provider === "GOOGLE" ? "Google" : "Outlook")).join(" + ");
  return (
    <div className={cn("flex items-center gap-2 rounded-xl py-1.5 pl-3 pr-1.5 text-xs glass", failing && "ring-1 ring-amber-400/40")}>
      {failing ? <AlertTriangle className="h-3.5 w-3.5 text-amber-300" /> : <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>}
      <div className="leading-tight">
        <p className="font-medium">{failing ? <Link href="/settings" className="hover:underline">{t.calendar.syncFailed}</Link> : fmt(t.calendar.synced, { provider: names })}</p>
        <p className="text-[10px] text-muted">{last ? fmt(t.calendar.lastSync, { time: formatDate(last, locale, true) }) : t.calendar.neverSynced}</p>
      </div>
      <Button size="icon" variant="ghost" className="h-7 w-7" title={t.calendar.syncNow} onClick={() => run(syncCalendarsNow, { success: false, onSuccess: () => router.refresh() })}>
        <RefreshCw className={cn("h-3.5 w-3.5", pending && "animate-spin")} />
      </Button>
    </div>
  );
}

function Chip({ item, ctx, compact }: { item: Placed; ctx: ViewCtx; compact?: boolean }) {
  const style = KIND_STYLE[item.kind];
  const draggable = ctx.canDrag(item);
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: ctx.dragKey === item.key ? 0.4 : 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      draggable={draggable}
      onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", item.key); ctx.setDragKey(item.key); }}
      onDragEndCapture={() => ctx.setDragKey(null)}
      onClick={(e) => { e.stopPropagation(); ctx.open(item); }}
      title={[item.title, item.subtitle, item.owner].filter(Boolean).join(" · ")}
      className={cn("flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium ring-1 ring-inset", style.chip, draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer")}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
      {!item.allDay && !compact && <span className="shrink-0 tabular-nums opacity-80">{timeFmt(ctx.tag, item.s)}</span>}
      <span className="truncate">{item.title}</span>
    </motion.button>
  );
}

function dropTarget(ctx: ViewCtx, compute: (e: React.DragEvent<HTMLElement>) => Date) {
  const item = ctx.placed.find((p) => p.key === ctx.dragKey);
  if (!item) return {};
  return {
    onDragOver: (e: React.DragEvent<HTMLElement>) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; },
    onDrop: (e: React.DragEvent<HTMLElement>) => { e.preventDefault(); ctx.drop(item, compute(e)); },
  };
}

/** Target date for a day-level drop: timed items keep their time of day. */
function keepTime(ctx: ViewCtx, target: Date) {
  const dragged = ctx.placed.find((p) => p.key === ctx.dragKey);
  return dragged && !dragged.allDay ? new Date(target.getFullYear(), target.getMonth(), target.getDate(), dragged.s.getHours(), dragged.s.getMinutes()) : startOfDay(target);
}

function MonthView({ ctx, from, month, onMore }: { ctx: ViewCtx; from: Date; month: number; onMore: (d: Date) => void }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const [today] = useState(() => new Date());
  const dragged = ctx.placed.find((p) => p.key === ctx.dragKey);
  return (
    <Card glow className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border bg-tint/[0.03]">
        {days.slice(0, 7).map((d) => (
          <div key={d.toISOString()} className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {new Intl.DateTimeFormat(ctx.tag, { weekday: "short" }).format(d)}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 grid-rows-6">
        {days.map((d, i) => {
          const dayItems = ctx.placed.filter((p) => overlapsDay(p.s, p.e, d)).sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.s.getTime() - b.s.getTime());
          const isToday = sameDay(d, today);
          const outside = d.getMonth() !== month;
          return (
            <motion.div
              key={d.toISOString()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: Math.min(i * 0.008, 0.3) }}
              onClick={() => ctx.onCreate(defaultStart(d), false)}
              {...dropTarget(ctx, () => keepTime(ctx, d))}
              className={cn(
                "group relative min-h-[118px] cursor-pointer border-b border-r border-border p-1.5 transition-colors hover:bg-brand-500/[0.04]",
                i % 7 === 6 && "border-r-0",
                outside && "bg-tint/[0.02]",
                dragged && "hover:bg-brand-500/10",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums",
                  isToday ? "bg-q font-semibold text-white shadow-[0_0_18px_rgb(16_174_232/0.55)]" : outside ? "text-muted/50" : "text-fg/80",
                )}>
                  {d.getDate()}
                </span>
                <Plus className="h-3.5 w-3.5 text-muted opacity-0 transition group-hover:opacity-100" />
              </div>
              <div className="space-y-0.5">
                {dayItems.slice(0, 3).map((it) => <Chip key={it.key} item={it} ctx={ctx} />)}
                {dayItems.length > 3 && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); onMore(d); }} className="w-full cursor-pointer rounded px-1.5 text-left text-[11px] font-medium text-brand-300 hover:underline">
                    {fmt(ctx.t.calendar.more, { n: dayItems.length - 3 })}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </Card>
  );
}

function WeekView({ ctx, from }: { ctx: ViewCtx; from: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
  const [now] = useState(() => new Date());
  const minutesFromTop = (d: Date) => (d.getHours() - HOUR_START) * 60 + d.getMinutes();
  const timeAt = (day: Date, e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const minutes = Math.max(0, Math.min((HOUR_END - HOUR_START) * 60 - 15, Math.round(((e.clientY - rect.top) / HOUR_PX) * 4) * 15));
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), HOUR_START, minutes);
  };

  return (
    <Card glow className="overflow-hidden">
      <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border bg-tint/[0.03]">
        <div />
        {days.map((d) => {
          const isToday = sameDay(d, now);
          return (
            <div key={d.toISOString()} className="flex items-center gap-2 border-l border-border px-2 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{new Intl.DateTimeFormat(ctx.tag, { weekday: "short" }).format(d)}</span>
              <span className={cn("flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums", isToday && "bg-q text-white shadow-[0_0_18px_rgb(16_174_232/0.55)]")}>{d.getDate()}</span>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border">
        <div className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted">{ctx.t.calendar.allDay}</div>
        {days.map((d) => (
          <div key={d.toISOString()} className="min-h-9 space-y-0.5 border-l border-border p-1" onClick={() => ctx.onCreate(startOfDay(d), true)} {...dropTarget(ctx, () => keepTime(ctx, d))}>
            {ctx.placed.filter((p) => p.allDay && overlapsDay(p.s, p.e, d)).map((it) => <Chip key={it.key} item={it} ctx={ctx} compact />)}
          </div>
        ))}
      </div>
      <div className="max-h-[620px] overflow-y-auto">
        <div className="grid grid-cols-[56px_repeat(7,1fr)]">
          <div>
            {hours.map((h) => (
              <div key={h} style={{ height: HOUR_PX }} className="relative pr-2 text-right text-[10px] tabular-nums text-muted">
                <span className="relative -top-1.5">{String(h).padStart(2, "0")}:00</span>
              </div>
            ))}
          </div>
          {days.map((d) => {
            const timed = ctx.placed.filter((p) => !p.allDay && sameDay(p.s, d));
            const laid = layoutColumns(timed.map((item) => ({ item, start: item.s.getTime(), end: Math.max(item.e.getTime(), item.s.getTime() + 20 * 60_000) })));
            const isToday = sameDay(d, now);
            return (
              <div
                key={d.toISOString()}
                className={cn("relative cursor-pointer border-l border-border", isToday && "bg-brand-500/[0.03]")}
                style={{ height: hours.length * HOUR_PX }}
                onClick={(e) => ctx.onCreate(timeAt(d, e), false)}
                {...dropTarget(ctx, (e) => timeAt(d, e))}
              >
                {hours.map((h) => <div key={h} style={{ top: (h - HOUR_START) * HOUR_PX }} className="pointer-events-none absolute inset-x-0 border-t border-border/60" />)}
                {isToday && minutesFromTop(now) >= 0 && minutesFromTop(now) <= hours.length * 60 && (
                  <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: (minutesFromTop(now) / 60) * HOUR_PX }}>
                    <div className="relative h-[2px] bg-q shadow-[0_0_12px_rgb(16_174_232)]">
                      <span className="absolute -left-1 -top-[3px] h-2 w-2 animate-pulse rounded-full bg-brand-cyan" />
                    </div>
                  </div>
                )}
                {laid.map(({ item: it, start, end, col, cols }) => {
                  const top = Math.max(0, (minutesFromTop(it.s) / 60) * HOUR_PX);
                  const height = Math.max(22, ((end - start) / 3_600_000) * HOUR_PX - 2);
                  const style = KIND_STYLE[it.kind];
                  return (
                    <motion.button
                      key={it.key}
                      type="button"
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: ctx.dragKey === it.key ? 0.4 : 1, scale: 1 }}
                      whileHover={{ scale: 1.02, zIndex: 20 }}
                      draggable={ctx.canDrag(it)}
                      onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", it.key); ctx.setDragKey(it.key); }}
                      onDragEndCapture={() => ctx.setDragKey(null)}
                      onClick={(e) => { e.stopPropagation(); ctx.open(it); }}
                      className={cn("absolute overflow-hidden rounded-lg py-1 pl-2.5 pr-1.5 text-left text-[11px] ring-1 ring-inset backdrop-blur-sm", style.chip, ctx.canDrag(it) ? "cursor-grab active:cursor-grabbing" : "cursor-pointer")}
                      style={{ top, height, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
                    >
                      <span className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", style.bar)} />
                      <p className="truncate font-semibold">{it.title}</p>
                      {height > 36 && <p className="truncate tabular-nums opacity-75">{timeFmt(ctx.tag, it.s)} – {timeFmt(ctx.tag, it.e)}</p>}
                      {height > 52 && it.subtitle && <p className="truncate opacity-75">{it.subtitle}</p>}
                    </motion.button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function AgendaView({ ctx, from, to }: { ctx: ViewCtx; from: Date; to: Date }) {
  const [today] = useState(() => new Date());
  const groups: [Date, Placed[]][] = [];
  for (let d = from; d < to; d = addDays(d, 1)) {
    const list = ctx.placed.filter((p) => overlapsDay(p.s, p.e, d)).sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.s.getTime() - b.s.getTime());
    if (list.length) groups.push([d, list]);
  }
  if (!groups.length) {
    return <Card className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted"><CalendarDays className="h-8 w-8 text-brand-300" />{ctx.t.calendar.noItems}</Card>;
  }
  return (
    <div className="space-y-6">
      {groups.map(([d, list], gi) => {
        const isToday = sameDay(d, today);
        return (
          <motion.section key={d.toISOString()} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(gi * 0.05, 0.5), ease: EASE }} className="grid gap-3 md:grid-cols-[120px_1fr]">
            <div className="flex items-center gap-3 md:block">
              <div className={cn("flex h-12 w-12 flex-col items-center justify-center rounded-xl", isToday ? "bg-gradient-to-br from-brand-500 to-brand-cyan text-white shadow-lg shadow-brand-500/30" : "glass")}>
                <span className="text-[10px] font-semibold uppercase leading-none">{new Intl.DateTimeFormat(ctx.tag, { month: "short" }).format(d)}</span>
                <span className="text-lg font-bold leading-none">{d.getDate()}</span>
              </div>
              <p className="text-sm font-semibold md:mt-2">{isToday ? ctx.t.common.today : new Intl.DateTimeFormat(ctx.tag, { weekday: "long" }).format(d)}</p>
            </div>
            <div className="space-y-2">
              {list.map((it, i) => {
                const style = KIND_STYLE[it.kind];
                return (
                  <motion.button
                    key={it.key}
                    type="button"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(gi * 0.05 + i * 0.03, 0.6), ease: EASE }}
                    whileHover={{ x: 4 }}
                    onClick={() => ctx.open(it)}
                    className="relative flex w-full cursor-pointer items-center gap-4 overflow-hidden rounded-xl py-3 pl-5 pr-4 text-left glass transition hover:border-brand-400/40"
                  >
                    <span className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", style.bar)} />
                    <div className="w-24 shrink-0 text-xs tabular-nums text-muted">
                      {it.allDay ? ctx.t.calendar.allDay : <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeFmt(ctx.tag, it.s)} – {timeFmt(ctx.tag, it.e)}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{it.title}</p>
                      {it.subtitle && <p className="flex items-center gap-1 truncate text-xs text-muted">{it.kind === "EVENT" || it.kind === "EXTERNAL" ? <MapPin className="h-3 w-3" /> : null}{it.subtitle}</p>}
                    </div>
                    <span className={cn("hidden rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset sm:inline", style.chip)}>{ctx.t.calendar.kinds[it.kind]}</span>
                    {it.owner && <Avatar name={it.owner} size={26} />}
                    {it.href && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" />}
                  </motion.button>
                );
              })}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}

function EventDialog({ state, onClose, onSubmit, onDelete, pending, canManage, currentUserId, vehicles, people, users }: {
  state: DialogState; onClose: () => void; onSubmit: (fd: FormData) => void; onDelete: (id: string) => void; pending: boolean;
  canManage: boolean; currentUserId: string; vehicles: Option[]; people: Option[]; users: Option[];
}) {
  const { t } = useI18n();
  const item = state?.mode === "edit" ? state.item : null;
  const ev = item?.event ?? null;
  const external = !!ev && ev.source !== "CRM";
  const editable = !item || item.movable;
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()} title={item ? t.calendar.editEvent : t.calendar.newEvent} description={external ? fmt(t.calendar.importedFrom, { provider: ev!.source === "GOOGLE" ? "Google" : "Outlook" }) : undefined} wide>
      {state && (
        <EventForm
          key={item?.key ?? state.mode + (state.mode === "create" ? state.start.toISOString() : "")}
          state={state}
          editable={editable}
          external={external}
          canAssign={canManage && !external}
          currentUserId={currentUserId}
          pending={pending}
          vehicles={vehicles}
          people={people}
          users={users}
          onSubmit={onSubmit}
          onCancel={onClose}
          onDelete={ev && editable ? () => onDelete(ev.id) : undefined}
        />
      )}
    </Dialog>
  );
}

function EventForm({ state, editable, external, canAssign, currentUserId, pending, vehicles, people, users, onSubmit, onCancel, onDelete }: {
  state: NonNullable<DialogState>; editable: boolean; external: boolean; canAssign: boolean; currentUserId: string; pending: boolean;
  vehicles: Option[]; people: Option[]; users: Option[]; onSubmit: (fd: FormData) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const { t } = useI18n();
  const item = state.mode === "edit" ? state.item : null;
  const ev = item?.event ?? null;
  const initialRange = item ? itemRange(item) : { start: state.mode === "create" ? state.start : new Date(), end: new Date((state.mode === "create" ? state.start : new Date()).getTime() + 3_600_000) };
  const [allDay, setAllDay] = useState(item ? item.allDay : state.mode === "create" && state.allDay);
  const startDefault = allDay ? toDateInput(initialRange.start) : toDateInput(initialRange.start, true);
  const endDefault = allDay ? toDateInput(item?.allDay ? addDays(initialRange.end, -1) : initialRange.start) : toDateInput(item && !item.allDay ? initialRange.end : new Date(initialRange.start.getTime() + 3_600_000), true);

  return (
    <form action={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <fieldset disabled={!editable} className="contents">
        <Field label={t.calendar.eventTitle} className="sm:col-span-2"><Input name="title" required maxLength={200} defaultValue={item?.title ?? ""} autoFocus /></Field>
        <Field label={t.calendar.type}><Select name="type" defaultValue={ev?.type ?? "APPOINTMENT"} options={enumOptions(t.enums.calendarEventType, CALENDAR_EVENT_TYPES)} /></Field>
        <div className="flex items-end pb-2.5"><Checkbox name="allDay" label={t.calendar.allDay} checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /></div>
        <Field label={t.calendar.start}><Input key={`s-${allDay}`} name="start" type={allDay ? "date" : "datetime-local"} required defaultValue={startDefault} /></Field>
        <Field label={t.calendar.end}><Input key={`e-${allDay}`} name="end" type={allDay ? "date" : "datetime-local"} required defaultValue={endDefault} /></Field>
        <Field label={t.calendar.location} className="sm:col-span-2"><Input name="location" maxLength={300} defaultValue={ev?.location ?? ""} /></Field>
        {!external && (
          <>
            <Field label={t.calendar.person}><Select name="person" defaultValue={ev?.person ?? ""} placeholder="—" options={people} /></Field>
            <Field label={t.calendar.vehicle}><Select name="vehicleId" defaultValue={ev?.vehicleId ?? ""} placeholder="—" options={vehicles} /></Field>
          </>
        )}
        {canAssign && users.length > 0 && (
          <Field label={t.calendar.owner} className="sm:col-span-2"><Select name="userId" defaultValue={ev?.userId ?? currentUserId} options={users} /></Field>
        )}
        <Field label={t.calendar.description} className="sm:col-span-2"><Textarea name="description" maxLength={4000} defaultValue={ev?.description ?? ""} /></Field>
      </fieldset>
      <div className="flex items-center justify-between gap-2 sm:col-span-2">
        {onDelete ? <Button type="button" variant="danger" onClick={onDelete}><Trash2 className="h-4 w-4" />{t.common.delete}</Button> : <span />}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>{t.common.cancel}</Button>
          {editable && <Button type="submit" loading={pending}><CalendarDays className="h-4 w-4" />{item ? t.common.save : t.common.create}</Button>}
        </div>
      </div>
    </form>
  );
}
