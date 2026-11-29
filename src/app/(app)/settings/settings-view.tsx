"use client";

import { AlertTriangle, CalendarDays, Check, CheckCircle2, Copy, Link2, RefreshCw, Unplug, X } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { disconnectCalendar, setCalendarShareNames, syncCalendarsNow } from "@/app/actions/calendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { useAction } from "@/components/ui/use-action";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import type { CalendarProviderId } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";

const EASE = [0.2, 0.7, 0.2, 1] as const;

type ProviderState = {
  id: CalendarProviderId;
  ready: boolean;
  connection: { email: string; status: string; lastSyncAt: string | null; shareCustomerNames: boolean } | null;
};

type Setup = {
  appUrl: boolean; encryptionKey: boolean; cronSecret: boolean;
  providers: { id: CalendarProviderId; configured: boolean; redirectUri: string | null }[];
};

const LOGO: Record<CalendarProviderId, { letter: string; gradient: string }> = {
  GOOGLE: { letter: "G", gradient: "from-[#4285f4] via-[#34a853] to-[#fbbc05]" },
  MICROSOFT: { letter: "O", gradient: "from-[#0078d4] to-[#28a8ea]" },
};

const ENV: Record<CalendarProviderId, string[]> = {
  GOOGLE: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  MICROSOFT: ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET", "MICROSOFT_TENANT_ID (optional)"],
};

export function SettingsView({ result, providers, setup }: { result: "connected" | "denied" | "error" | "not-configured" | null; providers: ProviderState[]; setup: Setup | null }) {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />

      {result && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("mb-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset", result === "connected" ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25" : "bg-amber-500/10 text-amber-300 ring-amber-400/25")}
        >
          {result === "connected" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {t.settings.result[result]}
        </motion.div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card glow className="pb-5">
          <CardHeader title={t.settings.integrations} hint={t.settings.integrationsHint} icon={<CalendarDays className="h-4 w-4" />} />
          <div className="mt-5 grid gap-4 px-5 md:grid-cols-2">
            {providers.map((p, i) => <ProviderCard key={p.id} p={p} index={i} />)}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">{t.settings.whatSyncs}</p>
          <ul className="mt-3 space-y-2.5">
            {t.settings.whatSyncsList.map((line, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.08, ease: EASE }} className="flex gap-2.5 text-sm text-fg/80">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-q-soft text-brand-300"><Check className="h-3 w-3" /></span>
                {line}
              </motion.li>
            ))}
          </ul>
        </Card>
      </div>

      {setup && <SetupCard setup={setup} />}
    </div>
  );
}

function ProviderCard({ p, index }: { p: ProviderState; index: number }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const c = p.connection;
  const statusText = !c ? null : c.status === "OK" ? t.settings.statusOk : c.status === "AUTH_ERROR" ? t.settings.statusAuth : t.settings.statusError;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + index * 0.08, duration: 0.5, ease: EASE }}
      className={cn("relative flex flex-col overflow-hidden rounded-2xl p-5 glass", c && c.status === "OK" && "ring-1 ring-emerald-400/25")}
    >
      {c && c.status === "OK" && <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />}
      <div className="relative flex items-center gap-3">
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-lg font-bold text-white shadow-lg", LOGO[p.id].gradient)}>{LOGO[p.id].letter}</div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t.settings[p.id]}</p>
          <p className="truncate text-xs text-muted">{c ? fmt(t.settings.connectedAs, { email: c.email }) : p.ready ? "—" : t.settings.notConfigured}</p>
        </div>
        {c && <Badge tone={c.status === "OK" ? "green" : "amber"} dot>{statusText}</Badge>}
      </div>

      {c ? (
        <div className="relative mt-4 space-y-3">
          <p className="text-xs text-muted">{c.lastSyncAt ? fmt(t.calendar.lastSync, { time: formatDate(c.lastSyncAt, locale, true) }) : t.calendar.neverSynced}</p>
          <div>
            <Checkbox
              label={t.settings.shareNames}
              defaultChecked={c.shareCustomerNames}
              onChange={(e) => run(() => setCalendarShareNames(p.id, e.target.checked), { onSuccess: () => router.refresh() })}
            />
            <p className="mt-1 pl-6.5 text-[11px] leading-relaxed text-muted">{t.settings.shareNamesHint}</p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {c.status === "AUTH_ERROR" && <Button size="sm" asChild><a href={`/api/calendar/connect/${p.id.toLowerCase()}`}><Link2 className="h-3.5 w-3.5" />{t.settings.connect}</a></Button>}
            <Button size="sm" variant="secondary" loading={pending} onClick={() => run(syncCalendarsNow, { success: false, onSuccess: () => router.refresh() })}>
              {!pending && <RefreshCw className="h-3.5 w-3.5" />}{t.calendar.syncNow}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => confirm(t.settings.disconnectConfirm) && run(() => disconnectCalendar(p.id), { onSuccess: () => router.refresh() })}>
              <Unplug className="h-3.5 w-3.5" />{t.settings.disconnect}
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative mt-4">
          {p.ready ? (
            <Button asChild className="w-full"><a href={`/api/calendar/connect/${p.id.toLowerCase()}`}><Link2 className="h-4 w-4" />{t.settings.connect}</a></Button>
          ) : (
            <p className="rounded-xl bg-tint/[0.04] px-3 py-2.5 text-xs text-muted ring-1 ring-inset ring-border">{t.settings.notConfiguredHint}</p>
          )}
        </div>
      )}
    </motion.div>
  );
}

function Status({ ok }: { ok: boolean }) {
  return ok ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <X className="h-3.5 w-3.5 text-rose-300" />;
}

function SetupCard({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("✓"));
  return (
    <Card className="mt-6 p-5">
      <p className="text-sm font-semibold">{t.settings.setupTitle}</p>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">{t.settings.setupHint}</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl bg-tint/[0.03] p-4 ring-1 ring-inset ring-border">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.settings.envVars}</p>
          <ul className="space-y-1.5 font-mono text-xs">
            <li className="flex items-center gap-2"><Status ok={setup.appUrl} />APP_URL</li>
            <li className="flex items-center gap-2"><Status ok={setup.encryptionKey} />CALENDAR_ENCRYPTION_KEY</li>
            <li className="flex items-center gap-2"><Status ok={setup.cronSecret} />CRON_SECRET <span className="font-sans text-muted">({t.common.optional})</span></li>
          </ul>
        </div>
        {setup.providers.map((p) => (
          <div key={p.id} className="rounded-xl bg-tint/[0.03] p-4 ring-1 ring-inset ring-border">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.settings[p.id]}</p>
            <ul className="space-y-1.5 font-mono text-xs">
              {ENV[p.id].map((v) => <li key={v} className="flex items-center gap-2"><Status ok={p.configured || v.includes("optional")} />{v}</li>)}
            </ul>
            <p className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.settings.redirectUri}</p>
            {p.redirectUri ? (
              <button type="button" onClick={() => copy(p.redirectUri!)} className="flex w-full cursor-pointer items-center gap-2 rounded-lg bg-tint/[0.05] px-2 py-1.5 text-left font-mono text-[11px] hover:text-brand-300">
                <span className="truncate">{p.redirectUri}</span><Copy className="h-3 w-3 shrink-0" />
              </button>
            ) : (
              <p className="font-mono text-[11px] text-muted">APP_URL/api/calendar/callback/{p.id.toLowerCase()}</p>
            )}
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">{t.settings.cronHint}</p>
    </Card>
  );
}
