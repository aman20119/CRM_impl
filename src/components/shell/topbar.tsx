"use client";

import { Menu, Search, Sparkles } from "lucide-react";
import { Magnetic } from "@/components/ui/motion";
import { useI18n } from "@/i18n/client";
import { LanguageSwitch } from "./language-switch";
import { useShell } from "./shell-context";
import { ThemeToggle } from "./theme-toggle";

export function Topbar() {
  const { t } = useI18n();
  const { setPaletteOpen, openAssistant, setMobileNavOpen } = useShell();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-bg/70 px-4 backdrop-blur-xl md:px-8">
      <button type="button" onClick={() => setMobileNavOpen(true)} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-tint/5 lg:hidden" aria-label="Menu">
        <Menu className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="group flex h-10 w-full max-w-md cursor-pointer items-center gap-3 rounded-xl glass px-3.5 text-sm text-muted transition hover:border-brand-400/40 hover:text-fg"
      >
        <Search className="h-4 w-4 transition group-hover:scale-110 group-hover:text-brand-300" />
        <span className="flex-1 text-left">{t.nav.search}</span>
        <kbd className="hidden rounded-md bg-tint/5 px-1.5 py-0.5 text-[10px] ring-1 ring-tint/10 sm:inline">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-2.5">
        <Magnetic className="hidden sm:inline-block">
          <button
            type="button"
            onClick={() => openAssistant()}
            className="shine group relative flex h-10 cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-[linear-gradient(96deg,#2f63e6,#10aee8,#2f63e6)] bg-[length:200%_100%] px-4 text-sm font-medium text-white shadow-[0_8px_26px_-6px_rgb(47_99_230/0.6)] animate-gradient"
          >
            <Sparkles className="relative h-4 w-4 transition-transform duration-500 group-hover:rotate-180" />
            <span className="relative">{t.nav.aiAssistant}</span>
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          </button>
        </Magnetic>
        <ThemeToggle />
        <LanguageSwitch />
      </div>
    </header>
  );
}
