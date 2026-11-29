import { cn } from "@/lib/utils";

export function Card({ className, glow, ...props }: React.ComponentProps<"div"> & { glow?: boolean }) {
  return <div className={cn("glass rounded-2xl", glow && "glow-border", className)} {...props} />;
}

export function CardHeader({ title, hint, icon, action, className }: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-5", className)}>
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-q-soft text-brand-300 ring-1 ring-brand-500/15">
            {icon}
          </div>
        )}
        <div>
          <h3 className="text-sm font-semibold text-fg">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
