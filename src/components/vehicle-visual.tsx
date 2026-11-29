import Image from "next/image";
import { cn } from "@/lib/utils";

const MAKE_GRADIENT: Record<string, string> = {
  BMW: "from-sky-600/50 via-blue-700/30 to-blue-950/40",
  Audi: "from-zinc-400/40 via-slate-600/30 to-rose-900/30",
  "Mercedes-Benz": "from-slate-300/40 via-slate-600/30 to-cyan-900/30",
  Porsche: "from-amber-500/40 via-red-700/30 to-zinc-900/40",
  Volkswagen: "from-blue-500/40 via-sky-700/30 to-slate-900/40",
  Volvo: "from-teal-500/40 via-slate-600/30 to-blue-900/40",
  Skoda: "from-emerald-500/40 via-teal-700/30 to-slate-900/40",
};

export function VehicleVisual({ make, model, imageUrl, className, large }: { make: string; model: string; imageUrl?: string | null; className?: string; large?: boolean }) {
  const gradient = MAKE_GRADIENT[make] ?? "from-brand-500/40 via-sky-700/30 to-slate-900/40";
  return (
    <div data-theme="dark" className={cn("group/vis relative overflow-hidden bg-navy", className)}>
      <div className={cn("absolute inset-0 bg-gradient-to-br", gradient)} />
      {imageUrl ? (
        <Image src={imageUrl} alt={`${make} ${model}`} fill unoptimized className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
      ) : (
        <>
          <div className="absolute inset-0 grid-bg opacity-70" />
          <div className="absolute inset-x-0 bottom-0 h-[38%] bg-[radial-gradient(ellipse_at_50%_0%,rgb(114_182_255/0.22),transparent_70%)]" />
          <div className="absolute left-1/2 top-[18%] h-[60%] w-[70%] -translate-x-1/2 rounded-full bg-[#10aee8]/20 blur-3xl transition-opacity duration-700 group-hover/vis:opacity-100 opacity-50" />
          <span className={cn("absolute -right-2 top-1 select-none font-display font-black uppercase leading-none tracking-tighter text-tint/[0.07]", large ? "text-8xl" : "text-6xl")}>
            {make.split("-")[0]}
          </span>
          <svg viewBox="0 0 400 140" className="absolute bottom-[12%] left-1/2 w-[82%] -translate-x-1/2 drop-shadow-[0_18px_25px_rgba(0,0,0,0.55)] transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/vis:-translate-x-[48%] group-hover/vis:scale-[1.04]">
            <defs>
              <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(255 255 255 / 0.85)" />
                <stop offset="100%" stopColor="rgb(255 255 255 / 0.35)" />
              </linearGradient>
              <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgb(34 211 238 / 0.55)" />
                <stop offset="100%" stopColor="rgb(47 99 230 / 0.35)" />
              </linearGradient>
            </defs>
            <ellipse cx="200" cy="128" rx="170" ry="7" fill="rgb(0 0 0 / 0.45)" />
            <path d="M28 104 C 26 86, 40 78, 70 74 L 128 66 C 150 44, 180 32, 228 32 C 268 32, 296 46, 318 66 L 352 72 C 372 76, 380 88, 378 104 L 372 110 L 34 110 Z" fill="url(#body)" />
            <path d="M142 66 C 160 48, 186 40, 222 40 L 226 66 Z M 236 40 C 266 41, 286 50, 304 66 L 240 66 Z" fill="url(#glass)" />
            <path d="M40 92 L 370 92" stroke="rgb(255 255 255 / 0.25)" strokeWidth="1.5" />
            <rect x="348" y="80" width="22" height="6" rx="3" fill="rgb(254 240 138 / 0.9)" />
            <rect x="30" y="82" width="14" height="5" rx="2.5" fill="rgb(248 113 113 / 0.9)" />
            {[100, 300].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="110" r="22" fill="#0b0d1a" />
                <circle cx={cx} cy="110" r="14" fill="none" stroke="rgb(255 255 255 / 0.5)" strokeWidth="3" />
                <circle cx={cx} cy="110" r="4" fill="rgb(255 255 255 / 0.7)" />
              </g>
            ))}
          </svg>
        </>
      )}
      <div className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-1000 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/vis:translate-x-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent to-transparent" />
    </div>
  );
}
