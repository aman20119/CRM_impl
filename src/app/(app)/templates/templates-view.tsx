"use client";

import { Braces, Eye, Mail, MessageCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createTemplate, deleteTemplate, restoreDefaultTemplates, updateTemplate } from "@/app/actions/messages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TiltCard } from "@/components/ui/motion";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { COMPANY } from "@/lib/company";
import { MESSAGE_CHANNELS, PLACEHOLDERS, renderTemplate, sampleVars, TEMPLATE_CATEGORIES, type MessageChannel, type TemplateCategory } from "@/lib/messaging/core";
import { cn } from "@/lib/utils";

type Template = { id: string; key: string | null; name: string; channel: string; category: string; locale: string; subject: string | null; body: string; marketing: boolean; active: boolean };

const EASE = [0.2, 0.7, 0.2, 1] as const;

export function TemplatesView({ templates, canManage, userName }: { templates: Template[]; canManage: boolean; userName: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [channel, setChannel] = useState<"ALL" | MessageChannel>("ALL");
  const [locale, setLocale] = useState<"ALL" | "de" | "en">("ALL");
  const [editing, setEditing] = useState<Template | "new" | null>(null);

  const list = templates.filter((x) => (channel === "ALL" || x.channel === channel) && (locale === "ALL" || x.locale === locale));
  const vars = useMemo(() => ({ de: sampleVars("de", COMPANY, userName), en: sampleVars("en", COMPANY, userName) }), [userName]);

  return (
    <div>
      <PageHeader
        title={t.templates.title}
        subtitle={t.templates.subtitle}
        actions={
          <>
            <Pills value={channel} onChange={setChannel} id="tpl-channel" options={[{ value: "ALL", label: t.common.all }, ...MESSAGE_CHANNELS.map((c) => ({ value: c, label: t.enums.messageChannel[c] }))]} />
            <Pills value={locale} onChange={setLocale} id="tpl-locale" options={[{ value: "ALL", label: t.common.all }, { value: "de", label: "DE" }, { value: "en", label: "EN" }]} />
            {canManage && (
              <>
                <Button variant="secondary" loading={pending} onClick={() => run(restoreDefaultTemplates, { success: false, onSuccess: (n) => { router.refresh(); toast.success(fmt(t.templates.restored, { n: n ?? 0 })); } })}>
                  <RotateCcw className="h-4 w-4" />{t.templates.restore}
                </Button>
                <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />{t.templates.new}</Button>
              </>
            )}
          </>
        }
      />

      {list.length === 0 ? (
        <Card><EmptyState title={t.common.empty} hint={canManage ? t.templates.restore : undefined} /></Card>
      ) : (
        <motion.div layout className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((x, i) => {
              const v = vars[x.locale === "en" ? "en" : "de"];
              const isWa = x.channel === "WHATSAPP";
              return (
                <motion.div key={x.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ delay: Math.min(i * 0.035, 0.4), duration: 0.45, ease: EASE }}>
                  <TiltCard max={5} className={cn("h-full rounded-2xl", !x.active && "opacity-55")}>
                    <Card glow className="h-full overflow-hidden">
                    <button type="button" onClick={() => setEditing(x)} className="flex h-full w-full cursor-pointer flex-col p-5 text-left">
                      <div className="flex items-start gap-3">
                        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-lg", isWa ? "bg-gradient-to-br from-green-500 to-emerald-500 shadow-green-500/25" : "bg-q shadow-brand-500/25")}>
                          {isWa ? <MessageCircle className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{x.name}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Badge tone="brand">{t.enums.templateCategory[x.category as TemplateCategory]}</Badge>
                            <Badge>{x.locale.toUpperCase()}</Badge>
                            {x.marketing && <Badge tone="amber">{t.messages.marketing}</Badge>}
                            {!x.active && <Badge tone="red">{t.templates.inactive}</Badge>}
                          </div>
                        </div>
                      </div>
                      <div className={cn("mt-4 flex-1 rounded-xl p-3 text-xs leading-relaxed ring-1 ring-inset", isWa ? "rounded-tl-sm bg-green-500/[0.07] ring-green-500/20" : "bg-tint/[0.03] ring-border")}>
                        {x.subject && <p className="mb-1.5 font-semibold text-fg">{renderTemplate(x.subject, v)}</p>}
                        <p className="line-clamp-5 whitespace-pre-line text-fg/75">{renderTemplate(x.body, v)}</p>
                      </div>
                    </button>
                    </Card>
                  </TiltCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing === "new" ? t.templates.new : canManage ? t.templates.edit : editing?.name ?? ""} wide>
        {editing && (
          <TemplateEditor
            key={editing === "new" ? "new" : editing.id}
            template={editing === "new" ? null : editing}
            readOnly={!canManage}
            vars={vars}
            pending={pending}
            onSubmit={(fd) => run(() => (editing === "new" ? createTemplate(fd) : updateTemplate(editing.id, fd)), { onSuccess: () => { setEditing(null); router.refresh(); } })}
            onDelete={editing !== "new" && canManage ? () => confirm(t.common.deleteConfirm) && run(() => deleteTemplate(editing.id), { success: t.common.deleted, onSuccess: () => { setEditing(null); router.refresh(); } }) : undefined}
          />
        )}
      </Dialog>
    </div>
  );
}

function Pills<V extends string>({ value, onChange, options, id }: { value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; id: string }) {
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

function TemplateEditor({ template, readOnly, vars, pending, onSubmit, onDelete }: {
  template: Template | null; readOnly: boolean; vars: Record<"de" | "en", ReturnType<typeof sampleVars>>; pending: boolean;
  onSubmit: (fd: FormData) => void; onDelete?: () => void;
}) {
  const { t } = useI18n();
  const [channel, setChannel] = useState<MessageChannel>((template?.channel as MessageChannel) ?? "EMAIL");
  const [locale, setLocale] = useState<"de" | "en">(template?.locale === "en" ? "en" : "de");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const lastFocus = useRef<"subject" | "body">("body");
  const labels = t.templates.placeholderLabels as Record<string, string>;

  const insert = (key: string) => {
    const token = `{{${key}}}`;
    const target = lastFocus.current === "subject" && channel === "EMAIL" ? subjectRef.current : bodyRef.current;
    if (!target) return;
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? start;
    const next = target.value.slice(0, start) + token + target.value.slice(end);
    if (target === subjectRef.current) setSubject(next);
    else setBody(next);
    requestAnimationFrame(() => { target.focus(); target.setSelectionRange(start + token.length, start + token.length); });
  };

  return (
    <form action={onSubmit} className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <fieldset disabled={readOnly} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Field label={t.templates.name} className="sm:col-span-2"><Input name="name" required maxLength={120} defaultValue={template?.name ?? ""} /></Field>
        <Field label={t.templates.channel}><Select name="channel" value={channel} onChange={(e) => setChannel(e.target.value as MessageChannel)} options={enumOptions(t.enums.messageChannel, MESSAGE_CHANNELS)} /></Field>
        <Field label={t.templates.locale}><Select name="locale" value={locale} onChange={(e) => setLocale(e.target.value as "de" | "en")} options={[{ value: "de", label: "Deutsch" }, { value: "en", label: "English" }]} /></Field>
        <Field label={t.templates.category} className="sm:col-span-2"><Select name="category" defaultValue={template?.category ?? "GENERAL"} options={enumOptions(t.enums.templateCategory, TEMPLATE_CATEGORIES)} /></Field>
        {channel === "EMAIL" && (
          <Field label={t.templates.subject} className="sm:col-span-2">
            <Input ref={subjectRef} name="subject" required maxLength={300} value={subject} onChange={(e) => setSubject(e.target.value)} onFocus={() => (lastFocus.current = "subject")} />
          </Field>
        )}
        <Field label={t.templates.body} className="sm:col-span-2">
          <Textarea ref={bodyRef} name="body" required maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} onFocus={() => (lastFocus.current = "body")} className="min-h-[220px] font-mono text-[12.5px] leading-relaxed" />
        </Field>
        <Checkbox name="marketing" label={t.templates.marketing} defaultChecked={template?.marketing} />
        <Checkbox name="active" label={t.templates.active} defaultChecked={template?.active ?? true} />
      </fieldset>

      <div className="min-w-0 space-y-4">
        {!readOnly && (
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted"><Braces className="h-3.5 w-3.5" />{t.templates.placeholders}</p>
            <p className="mb-2 text-[10px] text-muted">{t.templates.placeholdersHint}</p>
            <div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">
              {PLACEHOLDERS.map((p, i) => (
                <motion.button
                  key={p}
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.015 }}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => insert(p)}
                  className="cursor-pointer rounded-md bg-brand-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-brand-300 ring-1 ring-inset ring-brand-400/25 transition hover:bg-brand-500/20"
                  title={`{{${p}}}`}
                >
                  {labels[p] ?? p}
                </motion.button>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted"><Eye className="h-3.5 w-3.5" />{t.templates.preview} <span className="font-normal normal-case tracking-normal">· {t.templates.previewHint}</span></p>
          <motion.div
            key={channel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn("mt-2 max-h-80 overflow-y-auto rounded-2xl p-3.5 text-xs leading-relaxed ring-1 ring-inset", channel === "WHATSAPP" ? "rounded-tl-sm bg-green-500/[0.08] ring-green-500/25" : "bg-tint/[0.03] ring-border")}
          >
            {channel === "EMAIL" && <p className="mb-2 border-b border-border pb-2 font-semibold">{renderTemplate(subject, vars[locale]) || "—"}</p>}
            <p className="whitespace-pre-line text-fg/85">{renderTemplate(body, vars[locale]) || "—"}</p>
          </motion.div>
        </div>
      </div>

      {!readOnly && (
        <div className="flex items-center justify-between gap-2 lg:col-span-2">
          {onDelete ? <Button type="button" variant="danger" onClick={onDelete}><Trash2 className="h-4 w-4" />{t.common.delete}</Button> : <span />}
          <Button type="submit" loading={pending}>{template ? t.common.save : t.common.create}</Button>
        </div>
      )}
    </form>
  );
}
