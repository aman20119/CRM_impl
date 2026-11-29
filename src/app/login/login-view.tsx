"use client";

import { ArrowRight, BrainCircuit, Gauge, Lock, Mail, ShieldCheck, TrendingUp, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { LanguageSwitch } from "@/components/shell/language-switch";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { TiltCard } from "@/components/ui/motion";
import { AiOrb, Aurora } from "@/components/ui/aurora";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";

const float = (delay: number) => ({
  initial: { opacity: 0, y: 30, scale: 0.9 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { delay, duration: 0.8, ease: [0.2, 0.7, 0.2, 1] as const },
});

export function LoginView({ title }: { title: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(loginAction, {});

  return (
    <div className="relative grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <Aurora intense />

      <section data-theme="dark" className="section-dark relative hidden overflow-hidden p-12 lg:m-3 lg:flex lg:flex-col lg:justify-between lg:rounded-[28px]">
        <div aria-hidden className="pointer-events-none absolute inset-0 grid-bg" />
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-cyan/25 blur-3xl animate-aurora" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-20 h-[26rem] w-[26rem] rounded-full bg-brand-500/30 blur-3xl animate-aurora [animation-delay:-8s]" />
        <motion.div {...float(0)} className="relative flex items-center gap-3">
          <AiOrb size={36} />
          <div>
            <p className="font-display text-lg font-semibold">{t.app.name}</p>
            <p className="text-xs text-muted">{t.app.tagline}</p>
          </div>
        </motion.div>

        <div className="relative">
          <motion.h1
            {...float(0.1)}
            className="whitespace-pre-line font-display text-5xl font-semibold leading-[1.05] tracking-tight xl:text-6xl"
          >
            <span className="text-gradient">{t.login.heroTitle}</span>
          </motion.h1>
          <motion.p {...float(0.2)} className="mt-6 max-w-md text-base text-muted">
            {t.login.heroText}
          </motion.p>

          <TiltCard max={8} className="relative mt-14 h-64">
            <svg aria-hidden viewBox="0 0 600 260" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
              <defs><linearGradient id="route" x1="0" x2="1"><stop stopColor="#2f63e6" /><stop offset="1" stopColor="#10aee8" /></linearGradient></defs>
              <motion.path d="M 150 70 C 260 60, 330 40, 440 95" fill="none" stroke="url(#route)" strokeWidth="2" strokeDasharray="5 6" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 0.9, duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }} />
              <motion.path d="M 470 150 C 430 200, 360 220, 300 210" fill="none" stroke="url(#route)" strokeWidth="2" strokeDasharray="5 6" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 1.3, duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }} />
              {["M 150 70 C 260 60, 330 40, 440 95", "M 470 150 C 430 200, 360 220, 300 210"].map((p, i) => (
                <circle key={p} r="4" fill="#45d7f8">
                  <animateMotion dur="2.6s" begin={`${2 + i * 0.9}s`} repeatCount="indefinite" path={p} />
                  <animate attributeName="opacity" values="0;1;1;0" dur="2.6s" begin={`${2 + i * 0.9}s`} repeatCount="indefinite" />
                </circle>
              ))}
            </svg>
            <motion.div {...float(0.35)} className="absolute left-0 top-0 w-72 rounded-2xl glass glow-border p-4 animate-float [transform:translateZ(40px)]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-sm font-bold">92</div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Sophie Wagner</p>
                  <p className="text-xs text-muted">Porsche Taycan 4S · mobile.de</p>
                </div>
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">HOT</span>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-tint/[0.04] px-3 py-2 text-xs text-brand-300">
                <Zap className="h-3.5 w-3.5" /> {t.ai.actions.closeDeal}
              </div>
            </motion.div>

            <motion.div {...float(0.5)} className="absolute right-6 top-10 w-64 rounded-2xl glass glow-border p-4 animate-float [animation-delay:-2s]">
              <p className="flex items-center gap-2 text-xs text-muted"><Gauge className="h-3.5 w-3.5 text-cyan-glow" />{t.ai.priceEngine}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">€ 48.900</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tint/5">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-glow to-brand-500" initial={{ width: 0 }} animate={{ width: "72%" }} transition={{ delay: 1, duration: 1.5 }} />
              </div>
              <p className="mt-2 text-[11px] text-emerald-300">{t.ai.position.fair}</p>
            </motion.div>

            <motion.div {...float(0.65)} className="absolute bottom-0 left-24 w-60 rounded-2xl glass glow-border p-4 animate-float [animation-delay:-4s]">
              <p className="flex items-center gap-2 text-xs text-muted"><TrendingUp className="h-3.5 w-3.5 text-emerald-400" />{t.dashboard.revenueMonth}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">€ 412.300</p>
              <svg viewBox="0 0 200 40" className="mt-2 h-10 w-full">
                <motion.path
                  d="M0 32 C 30 30, 40 18, 70 22 S 110 8, 140 14 S 180 4, 200 6"
                  fill="none"
                  stroke="url(#lg)"
                  strokeWidth="2.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 1.1, duration: 1.8 }}
                />
                <defs><linearGradient id="lg"><stop stopColor="#2f63e6" /><stop offset="1" stopColor="#10aee8" /></linearGradient></defs>
              </svg>
            </motion.div>
          </TiltCard>
        </div>

        <motion.div {...float(0.8)} className="relative flex flex-wrap gap-6 text-sm text-muted">
          <span className="flex items-center gap-2"><BrainCircuit className="h-4 w-4 text-brand-400" />{t.login.feature1}</span>
          <span className="flex items-center gap-2"><Gauge className="h-4 w-4 text-cyan-glow" />{t.login.feature2}</span>
          <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" />{t.login.feature3}</span>
        </motion.div>
      </section>

      <section className="relative flex items-center justify-center p-6">
        <div className="absolute right-6 top-6 flex items-center gap-2.5"><ThemeToggle /><LanguageSwitch /></div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className="w-full max-w-sm rounded-3xl glass glow-border p-8 shadow-2xl shadow-brand-900/30"
        >
          <div className="mb-8 flex flex-col items-center text-center">
            <AiOrb size={52} />
            <h2 className="mt-5 font-display text-2xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{t.login.subtitle}</p>
          </div>

          <form action={action} className="space-y-4">
            <label className="block">
              <span className="label">{t.login.email}</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input name="email" type="email" required autoComplete="email" className="input pl-10" />
              </div>
            </label>
            <label className="block">
              <span className="label">{t.login.password}</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input name="password" type="password" required autoComplete="current-password" className="input pl-10" />
              </div>
            </label>
            {state?.error && (
              <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
                {state.error === "rateLimited" ? t.login.rateLimited : t.login.invalid}
              </motion.p>
            )}
            <Button type="submit" size="lg" loading={pending} className="group w-full">
              {t.login.submit}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
          </form>
        </motion.div>
      </section>
    </div>
  );
}
