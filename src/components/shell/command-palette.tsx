"use client";

import { Command } from "cmdk";
import { Car, Handshake, Magnet, Plus, Sparkles, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { globalSearch, type SearchHit } from "@/app/actions/ai";
import { useI18n } from "@/i18n/client";
import { NAV_ITEMS } from "./nav-items";
import { useShell } from "./shell-context";

const HIT_ICON = { lead: Magnet, customer: Users, vehicle: Car, deal: Handshake };

export function CommandPalette() {
  const { t } = useI18n();
  const router = useRouter();
  const { paletteOpen, setPaletteOpen, openAssistant, user } = useShell();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [, start] = useTransition();

  useEffect(() => {
    if (query.trim().length < 2) return;
    const id = setTimeout(() => start(async () => setHits(await globalSearch(query))), 180);
    return () => clearTimeout(id);
  }, [query]);

  const go = (href: string) => {
    setPaletteOpen(false);
    setQuery("");
    router.push(href);
  };

  const visibleHits = query.trim().length >= 2 ? hits : [];
  const itemCls = "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-fg/85 data-[selected=true]:bg-tint/[0.07] data-[selected=true]:text-fg";
  const groupCls = "px-2 py-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-muted/70";

  return (
    <AnimatePresence>
      {paletteOpen && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPaletteOpen(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: "spring", damping: 28, stiffness: 360 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface/95 shadow-2xl shadow-brand-900/40 glow-border"
          >
            <Command shouldFilter={false} label="Command palette" onKeyDown={(e) => e.key === "Escape" && setPaletteOpen(false)}>
              <div className="flex items-center gap-3 border-b border-border px-4">
                <Sparkles className="h-4 w-4 text-brand-300" />
                <Command.Input autoFocus value={query} onValueChange={setQuery} placeholder={t.nav.search} className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
              </div>
              <Command.List className="max-h-[60vh] overflow-y-auto p-1">
                {query.trim() && (
                  <Command.Group heading={t.nav.aiAssistant} className={groupCls}>
                    <Command.Item value={`ai-${query}`} onSelect={() => openAssistant(query)} className={itemCls}>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-cyan"><Sparkles className="h-3.5 w-3.5 text-white" /></span>
                      <span className="truncate">&ldquo;{query}&rdquo;</span>
                    </Command.Item>
                  </Command.Group>
                )}
                {visibleHits.length > 0 && (
                  <Command.Group heading={t.common.search.replace("…", "")} className={groupCls}>
                    {visibleHits.map((h) => {
                      const Icon = HIT_ICON[h.type];
                      return (
                        <Command.Item key={`${h.type}-${h.id}`} value={`${h.type}-${h.id}`} onSelect={() => go(h.href)} className={itemCls}>
                          <Icon className="h-4 w-4 text-muted" />
                          <span className="flex-1 truncate">{h.title}</span>
                          <span className="truncate text-xs text-muted">{h.subtitle}</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}
                <Command.Group heading="Navigation" className={groupCls}>
                  {NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role)).map((i) => (
                    <Command.Item key={i.href} value={`nav-${i.href}`} onSelect={() => go(i.href)} className={itemCls}>
                      <i.icon className="h-4 w-4 text-muted" />
                      {t.nav[i.label]}
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading={t.common.create} className={groupCls}>
                  {[
                    { href: "/leads?new=1", label: t.leads.new },
                    { href: "/customers?new=1", label: t.customers.new },
                    { href: "/vehicles?new=1", label: t.vehicles.new },
                    { href: "/deals?new=1", label: t.deals.new },
                  ].map((c) => (
                    <Command.Item key={c.href} value={`new-${c.href}`} onSelect={() => go(c.href)} className={itemCls}>
                      <Plus className="h-4 w-4 text-muted" />
                      {c.label}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
