"use client";

import { ArrowUp, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { askAssistant, type AssistantAnswer } from "@/app/actions/ai";
import { AiOrb } from "@/components/ui/aurora";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { useShell } from "./shell-context";

type Message = { id: number; role: "user" | "ai"; text: string; items?: AssistantAnswer["items"] };

const TONE_CLS = {
  hot: "from-pink-500 to-orange-400",
  warm: "from-brand-500 to-cyan-glow",
  cold: "from-slate-500 to-slate-400",
  info: "from-brand-cyan to-brand-500",
};

function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 14);
    return () => clearInterval(id);
  }, [text]);
  return <>{shown}</>;
}

export function AiAssistant() {
  const { t } = useI18n();
  const { assistantOpen, closeAssistant, assistantPrompt } = useShell();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const lastPrompt = useRef<string | null>(null);

  const ask = async (q: string) => {
    if (!q.trim() || thinking) return;
    setMessages((m) => [...m, { id: ++idRef.current, role: "user", text: q }]);
    setInput("");
    setThinking(true);
    try {
      const [answer] = await Promise.all([askAssistant(q), new Promise((r) => setTimeout(r, 650))]);
      setMessages((m) => [...m, { id: ++idRef.current, role: "ai", text: answer.text, items: answer.items }]);
    } catch {
      setMessages((m) => [...m, { id: ++idRef.current, role: "ai", text: t.common.error }]);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (assistantOpen && assistantPrompt && assistantPrompt !== lastPrompt.current) {
      lastPrompt.current = assistantPrompt;
      void ask(assistantPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantOpen, assistantPrompt]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  return (
    <AnimatePresence>
      {assistantOpen && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeAssistant} />
          <motion.aside
            initial={{ x: "100%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.6 }}
            transition={{ type: "spring", damping: 32, stiffness: 300 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface/90 backdrop-blur-2xl"
          >
            <div className="pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
            <div className="pointer-events-none absolute bottom-0 left-0 h-64 w-64 rounded-full bg-cyan-glow/10 blur-3xl" />

            <div className="relative flex items-center gap-3 border-b border-border px-5 py-4">
              <AiOrb size={36} />
              <div className="flex-1">
                <p className="font-semibold">{t.ai.assistantTitle}</p>
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />online · on-premise</p>
              </div>
              <button type="button" onClick={closeAssistant} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-tint/5 hover:text-fg"><X className="h-4 w-4" /></button>
            </div>

            <div ref={scrollRef} className="relative flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {messages.length === 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pt-6 text-center">
                  <div className="mx-auto w-fit"><AiOrb size={64} /></div>
                  <p className="mt-4 font-display text-lg font-semibold text-gradient">{t.ai.assistantTitle}</p>
                  <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{t.ai.assistantHint}</p>
                  <div className="mt-6 grid gap-2">
                    {t.ai.suggestions.map((s, i) => (
                      <motion.button
                        key={s}
                        type="button"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 + i * 0.07 }}
                        onClick={() => ask(s)}
                        className="group flex cursor-pointer items-center justify-between rounded-xl glass px-4 py-3 text-left text-sm transition hover:bg-tint/[0.07]"
                      >
                        {s}
                        <ChevronRight className="h-4 w-4 text-muted transition group-hover:translate-x-1 group-hover:text-brand-300" />
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}

              {messages.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start gap-2.5")}>
                  {m.role === "ai" && <div className="mt-1"><AiOrb size={22} /></div>}
                  <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm", m.role === "user" ? "bg-gradient-to-br from-brand-600 to-brand-cyan/80 text-white" : "glass")}>
                    {m.role === "ai" ? <Typewriter text={m.text} /> : m.text}
                    {m.items && m.items.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {m.items.map((it, i) => (
                          <motion.div key={it.href + i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08 }}>
                            <Link href={it.href} onClick={closeAssistant} className="group flex items-center gap-3 rounded-xl bg-tint/[0.04] px-3 py-2 ring-1 ring-tint/5 transition hover:bg-tint/[0.08]">
                              {it.badge && (
                                <span className={cn("flex h-8 min-w-8 items-center justify-center rounded-lg bg-gradient-to-br px-1.5 text-[10px] font-bold text-white", TONE_CLS[it.tone ?? "info"])}>{it.badge}</span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-medium">{it.title}</p>
                                <p className="truncate text-[11px] text-muted">{it.subtitle}</p>
                              </div>
                              <ChevronRight className="h-3.5 w-3.5 text-muted transition group-hover:translate-x-0.5" />
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}

              {thinking && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2.5">
                  <AiOrb size={22} />
                  <div className="flex items-center gap-2 rounded-2xl glass px-4 py-3 text-xs text-muted">
                    <span className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-brand-300" animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                      ))}
                    </span>
                    {t.ai.thinking}
                  </div>
                </motion.div>
              )}
            </div>

            <form onSubmit={(e) => { e.preventDefault(); void ask(input); }} className="relative border-t border-border p-4">
              <div className="flex items-center gap-2 rounded-2xl glass p-1.5 pl-4 focus-within:ring-4 focus-within:ring-brand-500/15">
                <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={300} placeholder={t.ai.assistantPlaceholder} className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted/70" />
                <button type="submit" disabled={!input.trim() || thinking} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-cyan text-white transition disabled:opacity-40">
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
