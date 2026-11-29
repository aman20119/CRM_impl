"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Role } from "@/lib/constants";

type ShellUser = { id: string; name: string; email: string; role: Role };

type ShellState = {
  user: ShellUser;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  assistantOpen: boolean;
  assistantPrompt: string | null;
  openAssistant: (prompt?: string) => void;
  closeAssistant: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
};

const ShellContext = createContext<ShellState | null>(null);

export function ShellProvider({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const openAssistant = useCallback((prompt?: string) => {
    setAssistantPrompt(prompt ?? null);
    setAssistantOpen(true);
    setPaletteOpen(false);
  }, []);
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAssistantOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(
    () => ({ user, paletteOpen, setPaletteOpen, assistantOpen, assistantPrompt, openAssistant, closeAssistant, mobileNavOpen, setMobileNavOpen }),
    [user, paletteOpen, assistantOpen, assistantPrompt, openAssistant, closeAssistant, mobileNavOpen],
  );
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside ShellProvider");
  return ctx;
}
