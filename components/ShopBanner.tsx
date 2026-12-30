import type { ReactNode } from "react";

/** The black and gold banner of the shop page, for other product pages. */
export default function ShopBanner({ badge, line, title, text, note }: {
  badge: string;
  line: string;
  title: string;
  text: ReactNode;
  note: string;
}) {
  return (
    <header className="relative w-full overflow-hidden border-b border-[#222] bg-[#0A0A0A] py-12 sm:py-16">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[70vw] max-h-[600px] w-[70vw] max-w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4AF37]/12 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #D4AF37 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />
      </div>

      <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-4 text-center">
        <p className="mb-3 inline-flex items-center rounded-full border border-[#D4AF37]/40 bg-black/60 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F5E6C8] shadow-md sm:text-[11px]">
          The Label 18 • {badge}
        </p>
        <h1 className="mb-2">
          <span className="block text-base font-light uppercase tracking-[0.18em] text-white/80 sm:text-xl md:text-2xl">
            {line}
          </span>
          <span className="mt-1 block bg-gradient-to-r from-[#FBF5E8] via-[#E6C35C] to-[#C59B27] bg-clip-text text-2xl font-bold uppercase tracking-[0.08em] text-transparent drop-shadow-[0_2px_15px_rgba(212,175,55,0.35)] sm:text-4xl md:text-5xl">
            {title}
          </span>
        </h1>
        <div className="my-2.5 h-[1.5px] w-10 bg-[#D4AF37]/60" />
        <p className="mx-auto max-w-lg text-sm font-light leading-relaxed text-white/80 sm:text-base">
          {text}
        </p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11px] uppercase tracking-normal text-white/75 sm:tracking-widest">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4AF37]" />
          {note}
        </p>
      </div>
    </header>
  );
}
