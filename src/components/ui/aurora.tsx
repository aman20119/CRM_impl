export function Aurora({ intense = false }: { intense?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 grid-bg" />
      <div
        className="absolute -top-1/3 -left-1/4 h-[75vh] w-[70vw] rounded-full blur-[110px] animate-aurora"
        style={{ background: "radial-gradient(circle, rgb(47 99 230 / 0.22), transparent 65%)", opacity: intense ? 1 : 0.75 }}
      />
      <div
        className="absolute top-1/4 -right-1/4 h-[65vh] w-[60vw] rounded-full blur-[110px] animate-aurora [animation-delay:-7s]"
        style={{ background: "radial-gradient(circle, rgb(16 174 232 / 0.2), transparent 65%)", opacity: intense ? 1 : 0.7 }}
      />
      <div
        className="absolute -bottom-1/3 left-1/4 h-[60vh] w-[60vw] rounded-full blur-[130px] animate-aurora [animation-delay:-14s]"
        style={{ background: "radial-gradient(circle, rgb(114 182 255 / 0.18), transparent 65%)", opacity: intense ? 1 : 0.6 }}
      />
    </div>
  );
}

export function AiOrb({ size = 28 }: { size?: number }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span className="absolute -inset-1 rounded-full bg-[conic-gradient(from_0deg,#2f63e6,#10aee8,#72b6ff,#2f63e6)] opacity-40 blur-md animate-spin-slow" />
      <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#2f63e6,#10aee8,#45d7f8,#72b6ff,#2f63e6)] animate-spin-slow" />
      <span className="absolute inset-[2px] rounded-full bg-navy" />
      <span className="absolute inset-[28%] rounded-full bg-gradient-to-br from-cyan-glow to-brand-500 blur-[2px] animate-pulse" />
      <span className="absolute left-[30%] top-[24%] h-[18%] w-[18%] rounded-full bg-white/80 blur-[1px]" />
    </span>
  );
}
