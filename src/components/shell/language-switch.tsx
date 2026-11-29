"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/app/actions/auth";
import { LOCALES } from "@/i18n";
import { useI18n } from "@/i18n/client";

export function LanguageSwitch() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [, start] = useTransition();

  return (
    <div role="group" aria-label={t.common.language} className="relative flex rounded-full glass p-0.5 text-xs font-semibold">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => start(async () => { await setLocaleAction(l); router.refresh(); })}
          className="relative z-10 cursor-pointer px-3 py-1.5 uppercase transition-colors"
          style={{ color: locale === l ? "#fff" : "var(--color-muted)" }}
        >
          {locale === l && (
            <motion.span layoutId="lang-pill" className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-brand-600 to-brand-cyan" transition={{ type: "spring", damping: 25, stiffness: 300 }} />
          )}
          {l}
        </button>
      ))}
    </div>
  );
}
