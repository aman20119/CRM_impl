"use client";

import { CalendarClock, FileSignature, KeyRound, Magnet } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { EASE_Q } from "@/components/ui/motion";

export type FlowStep = { label: string; value: number; href: string };

const ICONS = [Magnet, CalendarClock, FileSignature, KeyRound];
// Wavy route through the centres of 4 equal columns (viewBox 1000 x 120, node centres at y=60)
const ROUTE = "M 125 60 C 210 0, 290 120, 375 60 S 540 0, 625 60 S 790 120, 875 60";

/** Animated automation flow: route draws itself, data pulses travel between stages, nodes "arrive". */
export function FlowPipeline({ steps }: { steps: FlowStep[] }) {
  return (
    <div className="relative">
      <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="absolute inset-x-0 -top-[30px] h-[120px] w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="flow-grad" x1="0" x2="1">
            <stop offset="0%" stopColor="#2f63e6" />
            <stop offset="100%" stopColor="#10aee8" />
          </linearGradient>
          <filter id="flow-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path d={ROUTE} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
        <motion.path
          d={ROUTE}
          fill="none"
          stroke="url(#flow-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.8, delay: 0.3, ease: EASE_Q }}
        />
        {[0, 1, 2].map((i) => (
          <circle key={i} r="5" fill="#45d7f8" filter="url(#flow-glow)">
            <animateMotion dur="3.6s" begin={`${1.6 + i * 1.2}s`} repeatCount="indefinite" path={ROUTE} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.2 0.7 0.2 1" />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur="3.6s" begin={`${1.6 + i * 1.2}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </svg>

      <ol className="relative grid grid-cols-4">
        {steps.map((s, i) => {
          const Icon = ICONS[i]!;
          return (
            <motion.li
              key={s.label}
              initial={{ opacity: 0, y: 14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.5 + i * 0.32, duration: 0.6, ease: EASE_Q }}
              className="flex flex-col items-center text-center"
            >
              <Link href={s.href} className="group flex flex-col items-center">
                <span className="relative flex h-[60px] w-[60px] items-center justify-center rounded-2xl bg-[#0f1a2b] ring-1 ring-white/10 transition duration-500 group-hover:-translate-y-1 group-hover:ring-cyan-glow/60">
                  <span className="absolute inset-0 rounded-2xl bg-[linear-gradient(135deg,rgb(47_99_230/0.35),rgb(16_174_232/0.2))] opacity-0 transition group-hover:opacity-100" />
                  <motion.span
                    className="absolute -inset-1 rounded-[18px] ring-2 ring-cyan-glow/40"
                    animate={{ opacity: [0, 0.9, 0], scale: [0.92, 1.08, 1.15] }}
                    transition={{ duration: 3.6, delay: 1.6 + i * 0.9, repeat: Infinity, ease: "easeOut" }}
                  />
                  <Icon className="relative h-6 w-6 text-[#72b6ff]" />
                </span>
                <span className="mt-3 font-display text-2xl font-semibold text-white tabular-nums"><AnimatedNumber value={s.value} /></span>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#8a97ab] group-hover:text-[#72b6ff]">{s.label}</span>
              </Link>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

/** Infinite horizontal ticker (CELYQ "studio scroll" feel). */
export function Marquee({ items }: { items: React.ReactNode[] }) {
  if (items.length === 0) return null;
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
        {[...items, ...items].map((it, i) => (
          <div key={i} className="shrink-0">{it}</div>
        ))}
      </div>
    </div>
  );
}
