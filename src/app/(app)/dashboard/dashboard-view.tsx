"use client";

import { ArrowDownRight, ArrowUpRight, BrainCircuit, CalendarClock, Car, ChevronRight, Euro, Flame, Gauge, Lightbulb, Magnet, Activity as ActivityIcon, TriangleAlert, CheckCircle2, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FlowPipeline, Marquee, type FlowStep } from "@/components/flow-pipeline";
import { useShell } from "@/components/shell/shell-context";
import { useTheme } from "@/components/shell/theme-toggle";
import { TiltCard } from "@/components/ui/motion";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { AiOrb } from "@/components/ui/aurora";
import { Badge, leadStatusTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { AiBadge, Avatar } from "@/components/ui/misc";
import { ScoreRing } from "@/components/ui/score-ring";
import { useI18n } from "@/i18n/client";
import { cn, formatEUR } from "@/lib/utils";

export type DashboardData = {
  userName: string;
  kpis: { revenueMonth: number; revenueDelta: number | null; openLeads: number; hotLeads: number; stockValue: number; stockCount: number; conversion: number };
  trend: { month: string; revenue: number; deals: number }[];
  pipeline: { status: string; count: number }[];
  sources: { source: string; count: number }[];
  insights: { tone: "hot" | "warn" | "info" | "good"; text: string; href: string }[];
  flow: FlowStep[];
  agenda: { id: string; time: string; vehicle: string; person: string; status: string }[];
  topLeads: { id: string; name: string; score: number; status: string; vehicle: string | null }[];
  activities: { id: string; type: string; subject: string; who: string; target: string | null; at: string }[];
};

const SOURCE_COLORS = ["#2f63e6", "#10aee8", "#72b6ff", "#0f2a6b", "#45d7f8", "#5b8cf5", "#94a3b8"];
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.2, 0.7, 0.2, 1] as const } } };

function KpiCard({ icon: Icon, label, value, format, sub, delta, gradient }: {
  icon: typeof Euro; label: string; value: number; format: "eur" | "number" | "percent"; sub: React.ReactNode; delta?: number | null; gradient: string;
}) {
  return (
    <motion.div variants={item} className="h-full">
      <TiltCard className="group h-full rounded-2xl">
      <Card glow className="relative h-full overflow-hidden p-5">
        <div className={cn("absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-3xl transition-all duration-700 group-hover:scale-150 group-hover:opacity-50 bg-gradient-to-br", gradient)} />
        <div className="relative flex items-start justify-between [transform:translateZ(30px)]">
          <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110", gradient)}>
            <Icon className="h-5 w-5" />
          </div>
          {delta !== undefined && delta !== null && (
            <span className={cn("flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold", delta >= 0 ? "bg-emerald-500/12 text-emerald-300" : "bg-rose-500/12 text-rose-300")}>
              {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta).toFixed(1)}%
            </span>
          )}
        </div>
        <p className="relative mt-4 text-xs font-medium text-muted">{label}</p>
        <p className="relative mt-1 font-display text-2xl font-semibold tracking-tight md:text-[28px]">
          <AnimatedNumber value={value} format={format} />
        </p>
        <p className="relative mt-1 text-xs text-muted">{sub}</p>
        <div className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-q transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-x-100" />
      </Card>
      </TiltCard>
    </motion.div>
  );
}

const INSIGHT_STYLE = {
  hot: { icon: Flame, cls: "from-pink-500/20 to-orange-400/10 text-orange-300 ring-orange-400/20" },
  warn: { icon: TriangleAlert, cls: "from-amber-500/20 to-amber-400/5 text-amber-300 ring-amber-400/20" },
  info: { icon: Lightbulb, cls: "from-brand-500/20 to-cyan-glow/10 text-brand-300 ring-brand-400/20" },
  good: { icon: CheckCircle2, cls: "from-emerald-500/20 to-emerald-400/5 text-emerald-300 ring-emerald-400/20" },
};

export function DashboardView({ data }: { data: DashboardData }) {
  const { t, locale } = useI18n();
  const { openAssistant } = useShell();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t.dashboard.greetingMorning : hour < 18 ? t.dashboard.greetingAfternoon : t.dashboard.greetingEvening;
  const maxPipeline = Math.max(1, ...data.pipeline.map((p) => p.count));
  const dark = useTheme() === "dark";
  const chart = {
    grid: dark ? "rgb(255 255 255 / 0.06)" : "rgb(18 48 94 / 0.07)",
    axis: dark ? "#8a97ab" : "#626d79",
    tooltip: {
      background: dark ? "rgb(11 17 27 / 0.96)" : "rgb(255 255 255 / 0.97)",
      border: `1px solid ${dark ? "rgb(255 255 255 / 0.1)" : "#dbe1e8"}`,
      borderRadius: 12,
      fontSize: 12,
      color: dark ? "#eef3fa" : "#121923",
      boxShadow: "0 18px 40px -18px rgb(35 75 132 / 0.45)",
    },
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={item} data-theme="dark" className="section-dark relative overflow-hidden rounded-3xl p-6 shadow-[0_35px_80px_-30px_rgb(11_17_27/0.65)] md:p-8">
        <div className="pointer-events-none absolute inset-0 grid-bg" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-cyan/25 blur-3xl animate-aurora" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl animate-aurora [animation-delay:-9s]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <AiBadge label={t.ai.badge + " · Live"} />
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {greeting}, <span className="text-gradient">{data.userName}</span>
            </h1>
            <p className="mt-2 text-sm text-muted">{t.dashboard.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => openAssistant()}
            className="group flex cursor-pointer items-center gap-4 rounded-2xl bg-bg/40 p-3 pr-5 ring-1 ring-tint/10 backdrop-blur transition hover:bg-bg/60 hover:ring-brand-400/40"
          >
            <AiOrb size={44} />
            <div className="text-left">
              <p className="text-sm font-semibold">{t.ai.assistantTitle}</p>
              <p className="text-xs text-muted">{t.ai.suggestions[0]}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted transition group-hover:translate-x-1" />
          </button>
        </div>

        <div className="relative mt-8 border-t border-white/10 pt-6">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="h-[2px] w-7 rounded-full bg-q" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#72b6ff]">{t.dashboard.flowTitle}</span>
            <span className="text-[11px] text-muted">· {t.dashboard.flowHint}</span>
          </div>
          <FlowPipeline steps={data.flow} />
        </div>
      </motion.div>

      <motion.div variants={item} className="flex items-center gap-3">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-q px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow-[0_6px_18px_-6px_rgb(47_99_230/0.7)]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />{t.dashboard.liveFeed}
        </span>
        <Marquee
          items={data.activities.map((a) => (
            <span key={a.id} className="flex items-center gap-2 rounded-full glass px-3 py-1.5 text-xs">
              <Avatar name={a.who} size={20} />
              <span className="font-medium">{a.who}</span>
              <span className="text-muted">{t.enums.activityType[a.type as keyof typeof t.enums.activityType]} · {a.subject}{a.target ? ` – ${a.target}` : ""}</span>
            </span>
          ))}
        />
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Euro} label={t.dashboard.revenueMonth} value={data.kpis.revenueMonth} format="eur" delta={data.kpis.revenueDelta} sub={t.dashboard.vsLastMonth} gradient="from-[#2f63e6] to-[#10aee8]" />
        <KpiCard icon={Magnet} label={t.dashboard.openLeads} value={data.kpis.openLeads} format="number" sub={<span className="text-orange-300">{data.kpis.hotLeads} {t.dashboard.hotLeads}</span>} gradient="from-[#f43f5e] to-[#fb923c]" />
        <KpiCard icon={Car} label={t.dashboard.stockValue} value={data.kpis.stockValue} format="eur" sub={`${data.kpis.stockCount} ${t.dashboard.vehiclesInStock}`} gradient="from-[#0f2a6b] to-[#10aee8]" />
        <KpiCard icon={Gauge} label={t.dashboard.conversion} value={data.kpis.conversion} format="percent" sub="Won / (Won + Lost)" gradient="from-emerald-500 to-teal-400" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <motion.div variants={item} className="xl:col-span-2">
          <Card className="h-full">
            <CardHeader title={t.dashboard.salesTrend} hint={t.dashboard.salesTrendHint} icon={<ActivityIcon className="h-4 w-4" />} />
            <div className="h-72 px-2 pb-4 pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend} margin={{ left: 10, right: 16, top: 8 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2f63e6" stopOpacity={dark ? 0.5 : 0.28} />
                      <stop offset="100%" stopColor="#10aee8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="revStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#2f63e6" />
                      <stop offset="100%" stopColor="#10aee8" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="month" stroke={chart.axis} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                  <Tooltip
                    cursor={{ stroke: "#10aee8", strokeDasharray: "4 4" }}
                    contentStyle={chart.tooltip}
                    formatter={(v) => [formatEUR(Number(v), locale), t.dashboard.revenueMonth]}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="url(#revStroke)" strokeWidth={3} fill="url(#rev)" animationDuration={2000} activeDot={{ r: 6, fill: "#10aee8", stroke: dark ? "#0b111b" : "#fff", strokeWidth: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card glow className="relative h-full overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-px shimmer" />
            <CardHeader title={t.dashboard.aiInsights} hint={t.dashboard.aiInsightsHint} icon={<BrainCircuit className="h-4 w-4" />} action={<AiBadge label={t.ai.badge} />} />
            <div className="space-y-2.5 p-5">
              {data.insights.map((ins, i) => {
                const s = INSIGHT_STYLE[ins.tone];
                return (
                  <motion.div key={i} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.12, ease: [0.2, 0.7, 0.2, 1], duration: 0.6 }}>
                    <Link href={ins.href} className={cn("group flex items-start gap-3 rounded-xl bg-gradient-to-r p-3 ring-1 ring-inset transition hover:brightness-125", s.cls)}>
                      <s.icon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="flex-1 text-[13px] leading-snug text-fg/90">{ins.text}</p>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <motion.div variants={item}>
          <Card className="h-full">
            <CardHeader title={t.dashboard.pipeline} icon={<Magnet className="h-4 w-4" />} action={<Link href="/leads" className="text-xs text-brand-300 hover:underline">{t.common.viewAll}</Link>} />
            <div className="space-y-3.5 p-5">
              {data.pipeline.map((p, i) => (
                <div key={p.status}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-fg/80">{t.enums.leadStatus[p.status as keyof typeof t.enums.leadStatus]}</span>
                    <span className="font-semibold tabular-nums">{p.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-tint/5">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-brand-500 via-brand-cyan to-cyan-glow"
                      initial={{ width: 0 }}
                      animate={{ width: `${(p.count / maxPipeline) * 100}%` }}
                      transition={{ delay: 0.3 + i * 0.1, duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card className="h-full">
            <CardHeader title={t.dashboard.sources} icon={<Sparkles className="h-4 w-4" />} />
            <div className="flex items-center gap-4 p-5">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.sources} dataKey="count" nameKey="source" innerRadius={52} outerRadius={78} paddingAngle={3} stroke="none" animationDuration={1400}>
                      {data.sources.map((_, i) => <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={chart.tooltip} formatter={(v, n) => [v, t.enums.leadSource[n as keyof typeof t.enums.leadSource]]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-2 text-xs">
                {data.sources.map((s, i) => (
                  <li key={s.source} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: SOURCE_COLORS[i % SOURCE_COLORS.length] }} />
                    <span className="flex-1 text-fg/80">{t.enums.leadSource[s.source as keyof typeof t.enums.leadSource]}</span>
                    <span className="font-semibold tabular-nums">{s.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </motion.div>

        <motion.div variants={item} className="lg:col-span-2 xl:col-span-1">
          <Card className="h-full">
            <CardHeader title={t.dashboard.topLeads} icon={<Flame className="h-4 w-4" />} action={<AiBadge label={t.ai.score} />} />
            <ul className="space-y-1 p-3">
              {data.topLeads.map((l, i) => (
                <motion.li key={l.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.08 }}>
                  <Link href={`/leads/${l.id}`} className="group flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-tint/[0.04]">
                    <ScoreRing score={l.score} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{l.name}</p>
                      <p className="truncate text-xs text-muted">{l.vehicle ?? "—"}</p>
                    </div>
                    <Badge tone={leadStatusTone[l.status]}>{t.enums.leadStatus[l.status as keyof typeof t.enums.leadStatus]}</Badge>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <motion.div variants={item}>
          <Card className="h-full">
            <CardHeader title={t.dashboard.todayAgenda} icon={<CalendarClock className="h-4 w-4" />} action={<Link href="/test-drives" className="text-xs text-brand-300 hover:underline">{t.common.viewAll}</Link>} />
            <div className="p-5">
              {data.agenda.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">{t.dashboard.noAgenda}</p>
              ) : (
                <ol className="relative space-y-4 border-l border-tint/10 pl-5">
                  {data.agenda.map((a) => (
                    <li key={a.id} className="relative">
                      <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full bg-gradient-to-br from-cyan-glow to-brand-500 ring-4 ring-bg" />
                      <p className="text-xs font-semibold text-brand-300 tabular-nums">
                        {new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(a.time))}
                      </p>
                      <p className="text-sm font-medium">{a.vehicle}</p>
                      <p className="text-xs text-muted">{a.person}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card className="h-full">
            <CardHeader title={t.dashboard.recentActivity} icon={<ActivityIcon className="h-4 w-4" />} />
            <ul className="space-y-1 p-3">
              {data.activities.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl p-2.5">
                  <Avatar name={a.who} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm"><span className="font-medium">{a.who}</span> <span className="text-muted">· {t.enums.activityType[a.type as keyof typeof t.enums.activityType]}</span></p>
                    <p className="truncate text-xs text-muted">{a.subject}{a.target ? ` – ${a.target}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted tabular-nums">
                    {new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { day: "2-digit", month: "short" }).format(new Date(a.at))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
