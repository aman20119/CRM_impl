"use client";

import { Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { cn, initials } from "@/lib/utils";

const AVATAR_GRADIENTS = [
  "from-[#2f63e6] to-[#10aee8]",
  "from-[#1d4ed8] to-[#72b6ff]",
  "from-[#0e7490] to-[#45d7f8]",
  "from-[#0f2a6b] to-[#2f63e6]",
  "from-[#0891b2] to-[#34d399]",
  "from-[#2552c9] to-[#a5b4fc]",
];

export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const idx = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_GRADIENTS.length;
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white ring-2 ring-bg", AVATAR_GRADIENTS[idx], className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

export function AiBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand-500/20 via-brand-cyan/20 to-cyan-glow/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-300 ring-1 ring-inset ring-brand-400/30", className)}>
      <Sparkles className="h-3 w-3" />
      {label}
    </span>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-brand-500/25 blur-2xl" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl glass">
          <Sparkles className="h-6 w-6 text-brand-300" />
        </div>
      </div>
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-xs text-xs text-muted">{hint}</p>}
      {action}
    </div>
  );
}

const EASE = [0.2, 0.7, 0.2, 1] as const;

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE }} className="mb-2 flex items-center gap-2.5">
          <motion.span initial={{ width: 0 }} animate={{ width: 28 }} transition={{ duration: 0.7, ease: EASE }} className="h-[2px] rounded-full bg-q" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">AutoPilot / {title}</span>
        </motion.div>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          {title.split(" ").map((w, i) => (
            <motion.span
              key={i}
              className="mr-[0.25em] inline-block"
              initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.6, delay: 0.08 + i * 0.07, ease: EASE }}
            >
              {w}
            </motion.span>
          ))}
        </h1>
        {subtitle && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25, duration: 0.6 }} className="mt-1.5 text-sm text-muted">
            {subtitle}
          </motion.p>
        )}
      </div>
      {actions && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5, ease: EASE }} className="flex flex-wrap items-center gap-2">
          {actions}
        </motion.div>
      )}
    </div>
  );
}
