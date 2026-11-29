"use client";

import { Toaster } from "sonner";
import { useTheme } from "./theme-toggle";

export function ThemedToaster() {
  const theme = useTheme();
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      toastOptions={{ className: "!bg-surface/95 !backdrop-blur-xl !border !border-border !text-fg !rounded-xl !shadow-[0_18px_40px_-18px_rgb(35_75_132/0.45)]" }}
    />
  );
}
