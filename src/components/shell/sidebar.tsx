"use client";

import { LogOut, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { AiOrb } from "@/components/ui/aurora";
import { Avatar } from "@/components/ui/misc";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useShell } from "./shell-context";

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { user, openAssistant } = useShell();
  const items = NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role));
  const sections = [
    { key: "main", label: null },
    { key: "sales", label: t.nav.sectionSales },
    { key: "stock", label: t.nav.sectionStock },
    { key: "admin", label: t.nav.sectionAdmin },
  ] as const;

  return (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 px-5 py-6">
        <AiOrb size={34} />
        <div className="leading-tight">
          <p className="font-display text-[15px] font-semibold tracking-tight">{t.app.name}</p>
          <p className="text-[11px] text-muted">{t.app.tagline}</p>
        </div>
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3">
        {sections.map((s) => {
          const sectionItems = items.filter((i) => i.section === s.key);
          if (!sectionItems.length) return null;
          return (
            <div key={s.key}>
              {s.label && <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/60">{s.label}</p>}
              <ul className="space-y-0.5">
                {sectionItems.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                          active ? "text-white" : "text-muted hover:text-fg",
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="nav-active"
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500/25 via-brand-500/10 to-transparent ring-1 ring-inset ring-brand-400/25"
                            transition={{ type: "spring", damping: 30, stiffness: 350 }}
                          />
                        )}
                        {active && <motion.span layoutId="nav-bar" className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-cyan-glow to-brand-500 shadow-[0_0_14px_rgb(16_174_232)]" />}
                        <Icon className={cn("relative h-[18px] w-[18px] transition-transform group-hover:scale-110", active && "text-brand-300")} />
                        <span className="relative">{t.nav[item.label]}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="space-y-3 p-3">
        <button
          type="button"
          onClick={() => { openAssistant(); onNavigate?.(); }}
          className="group relative w-full cursor-pointer overflow-hidden rounded-2xl p-4 text-left glass glow-border"
        >
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-brand-cyan/30 blur-2xl transition-transform duration-700 group-hover:scale-150" />
          <div className="relative flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-cyan-glow" /> {t.nav.aiAssistant}
          </div>
          <p className="relative mt-1 text-[11px] leading-relaxed text-muted">{t.ai.assistantHint}</p>
          <kbd className="relative mt-2 inline-block rounded-md bg-tint/5 px-1.5 py-0.5 text-[10px] text-muted ring-1 ring-tint/10">Ctrl J</kbd>
        </button>

        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar name={user.name} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-[11px] text-muted">{t.enums.role[user.role]}</p>
          </div>
          <form action={logoutAction}>
            <button type="submit" title={t.nav.logout} className="cursor-pointer rounded-lg p-2 text-muted transition hover:bg-tint/5 hover:text-rose-300">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { mobileNavOpen, setMobileNavOpen } = useShell();
  return (
    <>
      <aside data-theme="dark" className="section-dark fixed inset-y-0 left-0 z-30 hidden w-64 overflow-hidden border-r border-white/5 lg:block">
        <div aria-hidden className="pointer-events-none absolute inset-0 grid-bg opacity-60" />
        <div aria-hidden className="pointer-events-none absolute -left-20 top-1/3 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl animate-aurora" />
        <div className="relative h-full"><NavContent /></div>
      </aside>
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileNavOpen(false)} />
            <motion.aside
              data-theme="dark"
              className="section-dark fixed inset-y-0 left-0 z-50 w-72 border-r border-white/5 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <NavContent onNavigate={() => setMobileNavOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
