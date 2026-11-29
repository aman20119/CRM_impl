"use client";

import { animate, useInView, useMotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";

export function AnimatedNumber({ value, format = "number", suffix = "" }: { value: number; format?: "number" | "eur" | "percent"; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const { locale } = useI18n();

  useEffect(() => {
    const tag = locale === "en" ? "en-GB" : "de-DE";
    const formatter =
      format === "eur"
        ? new Intl.NumberFormat(tag, { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
        : new Intl.NumberFormat(tag, { maximumFractionDigits: format === "percent" ? 1 : 0 });
    const unsub = mv.on("change", (v) => {
      if (ref.current) ref.current.textContent = formatter.format(v) + (format === "percent" ? " %" : "") + suffix;
    });
    if (inView) animate(mv, value, { duration: 1.6, ease: [0.2, 0.7, 0.2, 1] });
    return unsub;
  }, [inView, value, format, suffix, mv, locale]);

  return <span ref={ref} className="tabular-nums">0</span>;
}
