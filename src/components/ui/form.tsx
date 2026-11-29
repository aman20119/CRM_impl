import { cn } from "@/lib/utils";

export function Field({ label, children, className, hint }: { label: string; children: React.ReactNode; className?: string; hint?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted/70">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn("input", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn("input min-h-[84px] resize-y", className)} {...props} />;
}

export function Select({ className, options, placeholder, ...props }: React.ComponentProps<"select"> & {
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <select className={cn("input select-arrow pr-9", className)} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function Checkbox({ label, className, ...props }: React.ComponentProps<"input"> & { label: string }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2.5 text-sm text-fg/90", className)}>
      <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-border bg-tint/5 accent-brand-500" {...props} />
      {label}
    </label>
  );
}

export function toDateInput(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  const base = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return withTime ? `${base}T${pad(date.getHours())}:${pad(date.getMinutes())}` : base;
}
