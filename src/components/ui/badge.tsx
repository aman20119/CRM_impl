import { cn } from "@/lib/utils";

const tones = {
  default: "bg-tint/[0.06] text-fg/80 ring-tint/10",
  brand: "bg-brand-500/15 text-brand-300 ring-brand-400/25",
  green: "bg-emerald-500/12 text-emerald-300 ring-emerald-400/25",
  amber: "bg-amber-500/12 text-amber-300 ring-amber-400/25",
  red: "bg-rose-500/12 text-rose-300 ring-rose-400/25",
  cyan: "bg-cyan-500/12 text-cyan-300 ring-cyan-400/25",
  violet: "bg-[#0f2a6b]/10 text-brand-300 ring-[#2f63e6]/25",
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone = "default", className, dot, ...props }: React.ComponentProps<"span"> & { tone?: BadgeTone; dot?: boolean }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", tones[tone], className)}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {props.children}
    </span>
  );
}

export const leadStatusTone: Record<string, BadgeTone> = {
  NEW: "cyan", CONTACTED: "brand", TEST_DRIVE: "violet", NEGOTIATION: "amber", WON: "green", LOST: "red",
};
export const dealStageTone: Record<string, BadgeTone> = {
  QUOTE: "cyan", NEGOTIATION: "amber", CONTRACT: "violet", WON: "green", DELIVERED: "brand", LOST: "red",
};
export const vehicleStatusTone: Record<string, BadgeTone> = {
  IN_STOCK: "green", RESERVED: "amber", SOLD: "brand", IN_TRANSIT: "cyan",
};
export const testDriveTone: Record<string, BadgeTone> = {
  SCHEDULED: "cyan", COMPLETED: "green", CANCELLED: "default", NO_SHOW: "red",
};
