"use client";

import { AlertTriangle, Copy, Loader2, Mail, MessageCircle, Send, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { loadComposer, logMessage } from "@/app/actions/messages";
import { useShell } from "@/components/shell/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { useAction } from "@/components/ui/use-action";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import type { ComposerContext, MessageTarget } from "@/lib/messaging/context";
import { checkConsent, MAILTO_SAFE_LENGTH, mailtoUrl, missingPlaceholders, normalizePhone, renderTemplate, whatsappUrl, type MessageChannel, type TemplateCategory } from "@/lib/messaging/core";
import { cn } from "@/lib/utils";

type Template = { id: string; name: string; channel: string; category: string; locale: string; subject: string | null; body: string; marketing: boolean };
type Loaded = { context: ComposerContext; templates: Template[] };
type Lang = "de" | "en";

const EASE = [0.2, 0.7, 0.2, 1] as const;

export function MessageComposer({ target, compact, className }: { target: MessageTarget; compact?: boolean; className?: string }) {
  const { t } = useI18n();
  const { user } = useShell();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [loading, startLoading] = useTransition();

  if (user.role === "ACCOUNTING") return null;

  const openComposer = () => {
    setOpen(true);
    startLoading(async () => {
      const r = await loadComposer(target);
      if (r.ok && r.data) setData(r.data);
      else { toast.error(t.common.error); setOpen(false); }
    });
  };

  return (
    <>
      {compact ? (
        <Button size="sm" variant="secondary" title={t.messages.send} onClick={openComposer} className={className}><Send className="h-3.5 w-3.5" /></Button>
      ) : (
        <Button variant="secondary" onClick={openComposer} className={className}><Send className="h-4 w-4" />{t.messages.send}</Button>
      )}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setData(null); }} title={t.messages.send} description={data?.context.recipient.name} wide>
        {loading || !data ? (
          <div className="flex h-72 flex-col items-center justify-center gap-3 text-sm text-muted">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.4, ease: "linear" }}><Sparkles className="h-6 w-6 text-brand-300" /></motion.div>
            {t.ai.thinking}
          </div>
        ) : (
          <ComposerBody data={data} target={target} onDone={() => { setOpen(false); setData(null); }} />
        )}
      </Dialog>
    </>
  );
}

function pickTemplate(templates: Template[], channel: MessageChannel, locale: Lang, category: TemplateCategory | string | null) {
  const pool = templates.filter((x) => x.channel === channel && x.locale === locale);
  return pool.find((x) => x.category === category) ?? null;
}

function ComposerBody({ data, target, onDone }: { data: Loaded; target: MessageTarget; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const { context, templates } = data;
  const r = context.recipient;
  const phone = normalizePhone(r.phone);

  const initialChannel: MessageChannel = r.email || !phone ? "EMAIL" : "WHATSAPP";
  const initialTemplate = pickTemplate(templates, initialChannel, "de", context.suggestedCategory);
  const [channel, setChannel] = useState<MessageChannel>(initialChannel);
  const [locale, setLocale] = useState<Lang>("de");
  const [template, setTemplate] = useState<Template | null>(initialTemplate);
  const [subject, setSubject] = useState(initialTemplate?.subject ? renderTemplate(initialTemplate.subject, context.vars.de) : "");
  const [body, setBody] = useState(initialTemplate ? renderTemplate(initialTemplate.body, context.vars.de) : "");

  const apply = (tpl: Template | null, lang: Lang = locale) => {
    setTemplate(tpl);
    const vars = context.vars[lang];
    setSubject(tpl?.subject ? renderTemplate(tpl.subject, vars) : "");
    setBody(tpl ? renderTemplate(tpl.body, vars) : "");
  };
  const switchTo = (ch: MessageChannel, lang: Lang) => {
    setChannel(ch);
    setLocale(lang);
    apply(pickTemplate(templates, ch, lang, template?.category ?? context.suggestedCategory), lang);
  };

  const list = templates.filter((x) => x.channel === channel && x.locale === locale);
  const consent = checkConsent(channel, !!template?.marketing, r);
  const missing = useMemo(() => (template ? missingPlaceholders(`${template.subject ?? ""} ${template.body}`, context.vars[locale]) : []), [template, context.vars, locale]);
  const url = channel === "EMAIL" ? (r.email ? mailtoUrl(r.email, subject, body) : "") : phone ? whatsappUrl(phone, body) : "";
  const tooLong = channel === "EMAIL" && url.length > MAILTO_SAFE_LENGTH;
  const labels = t.templates.placeholderLabels as Record<string, string>;

  const send = () => {
    if (!consent.ok || !body.trim()) return;
    if (channel === "EMAIL") window.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
    run(() => logMessage({ target, channel, templateId: template?.id ?? null, subject, body }), {
      success: t.messages.logged,
      onSuccess: () => { onDone(); router.refresh(); },
    });
  };

  return (
    <div className="grid gap-5 md:grid-cols-[230px_1fr]">
      <div className="space-y-4">
        <div className="flex rounded-xl glass p-1">
          {(["EMAIL", "WHATSAPP"] as const).map((ch) => {
            const Icon = ch === "EMAIL" ? Mail : MessageCircle;
            return (
              <button key={ch} type="button" onClick={() => switchTo(ch, locale)} className={cn("relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition", channel === ch ? "text-white" : "text-muted hover:text-fg")}>
                {channel === ch && <motion.span layoutId="composer-channel" className={cn("absolute inset-0 rounded-lg", ch === "EMAIL" ? "bg-q" : "bg-gradient-to-r from-green-500 to-emerald-500")} />}
                <Icon className="relative h-3.5 w-3.5" /><span className="relative">{t.enums.messageChannel[ch]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t.messages.language}</span>
          <div className="flex rounded-lg glass p-0.5">
            {(["de", "en"] as const).map((l) => (
              <button key={l} type="button" onClick={() => switchTo(channel, l)} className={cn("cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase transition", locale === l ? "bg-brand-500/20 text-brand-300" : "text-muted hover:text-fg")}>{l}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.messages.templates}</p>
          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            <TemplateButton active={!template} onClick={() => apply(null)} index={0}>
              <span className="font-medium">{t.messages.freeText}</span>
            </TemplateButton>
            {list.map((x, i) => (
              <TemplateButton key={x.id} active={template?.id === x.id} onClick={() => apply(x)} index={i + 1}>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{x.name}</span>
                  {x.category === context.suggestedCategory && <Sparkles className="h-3 w-3 shrink-0 text-cyan-glow" aria-label={t.messages.suggested} />}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                  {t.enums.templateCategory[x.category as TemplateCategory]}
                  {x.marketing && <span className="rounded bg-amber-500/15 px-1 text-amber-300">{t.messages.marketing}</span>}
                </span>
              </TemplateButton>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-tint/[0.03] px-3 py-2.5 text-sm ring-1 ring-inset ring-border">
          <span className="text-muted">{t.messages.to}:</span>
          <span className="font-medium">{r.name}</span>
          <span className="truncate text-muted">{channel === "EMAIL" ? r.email ?? "—" : r.phone ?? "—"}</span>
          <span className="ml-auto flex gap-1">
            <Badge tone={r.consentEmail ? "green" : "default"}><Mail className="h-3 w-3" />{r.consentEmail ? "✓" : "—"}</Badge>
            <Badge tone={r.consentWhatsapp ? "green" : "default"}><MessageCircle className="h-3 w-3" />{r.consentWhatsapp ? "✓" : "—"}</Badge>
          </span>
        </div>

        <AnimatePresence mode="popLayout">
          {!consent.ok && (
            <motion.div key={consent.reason} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300 ring-1 ring-inset ring-rose-400/25">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t.messages.blocked[consent.reason]}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {channel === "EMAIL" && (
          <Field label={t.messages.subject}><Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} /></Field>
        )}
        <Field label={t.messages.body}>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={10_000}
            className={cn("min-h-[260px] font-[450] leading-relaxed", channel === "WHATSAPP" && "rounded-2xl rounded-tl-sm border-green-500/30 bg-green-500/[0.06]")}
          />
        </Field>

        {(missing.length > 0 || tooLong) && (
          <div className="space-y-1.5 text-[11px] text-amber-300">
            {missing.length > 0 && <p className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" />{fmt(t.messages.missing, { list: missing.map((m) => labels[m] ?? m).join(", ") })}</p>}
            {tooLong && <p className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" />{t.messages.tooLong}</p>}
          </div>
        )}

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-300" />
          <span>{t.messages.hint}{context.links.leadId ? ` ${t.messages.automation}` : ""}</span>
        </p>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => navigator.clipboard.writeText(channel === "EMAIL" ? `${subject}\n\n${body}` : body).then(() => toast.success(t.messages.copied))}>
            <Copy className="h-4 w-4" />{t.messages.copy}
          </Button>
          <Button
            type="button"
            onClick={send}
            disabled={!consent.ok || !body.trim() || pending}
            className={cn(channel === "WHATSAPP" && "bg-[linear-gradient(96deg,#16a34a,#10b981,#16a34a)] shadow-[0_8px_26px_-6px_rgb(22_163_74/0.55)]")}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : channel === "EMAIL" ? <Mail className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
            {channel === "EMAIL" ? t.messages.openEmail : t.messages.openWhatsapp}
          </Button>
        </div>
      </div>
    </div>
  );
}

function TemplateButton({ active, onClick, index, children }: { active: boolean; onClick: () => void; index: number; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3), ease: EASE }}
      whileHover={{ x: 2 }}
      className={cn(
        "relative flex w-full cursor-pointer flex-col overflow-hidden rounded-xl px-3 py-2 text-left text-xs ring-1 ring-inset transition",
        active ? "bg-brand-500/12 text-fg ring-brand-400/40" : "ring-border hover:bg-tint/[0.04]",
      )}
    >
      {active && <motion.span layoutId="composer-tpl" className="absolute inset-y-1 left-0 w-1 rounded-r-full bg-q" />}
      {children}
    </motion.button>
  );
}
