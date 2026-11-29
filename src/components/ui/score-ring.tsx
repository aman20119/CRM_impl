"use client";

import { motion } from "motion/react";
import { leadTemperature } from "@/lib/ai";

const COLORS = { hot: ["#f43f5e", "#fb923c"], warm: ["#2f63e6", "#10aee8"], cold: ["#64748b", "#94a3b8"] };

export function ScoreRing({ score, size = 44, stroke = 4 }: { score: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const temp = leadTemperature(score);
  const [from, to] = COLORS[temp];
  const id = `sr-${temp}-${size}`;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} style={{ stroke: "color-mix(in oklab, var(--tint) 10%, transparent)" }} strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (score / 100) * c }}
          transition={{ duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums" style={{ fontSize: size * 0.28 }}>
        {score}
      </span>
      {temp === "hot" && <span className="absolute inset-0 rounded-full animate-pulse-ring" />}
    </div>
  );
}
