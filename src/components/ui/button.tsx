import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 active:scale-[0.97] cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "shine text-white bg-[linear-gradient(96deg,#2f63e6,#10aee8,#2f63e6)] bg-[length:200%_100%] hover:bg-[position:100%_0] shadow-[0_8px_26px_-6px_rgb(47_99_230/0.55)] hover:shadow-[0_14px_36px_-8px_rgb(16_174_232/0.7)] hover:-translate-y-0.5",
        secondary: "glass text-fg hover:border-brand-400/40 hover:text-brand-300 hover:-translate-y-0.5",
        ghost: "text-muted hover:text-fg hover:bg-tint/[0.06]",
        danger: "bg-red-500/10 text-red-300 border border-red-500/20 hover:bg-red-500/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {asChild ? children : <>{loading && <Loader2 className="h-4 w-4 animate-spin" />}{children}</>}
    </Comp>
  );
}
