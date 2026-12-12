"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { IconArrowDown, IconBox, IconClock, IconDoc, IconShield, IconWarning } from "@/components/ui/Icons";
import { WarehouseIllustration } from "./WarehouseIllustration";

const SLIDES = [
  { Icon: IconWarning, title: "Never run out", text: "Low-stock alerts tell you what to reorder before shelves go empty." },
  { Icon: IconClock, title: "Every movement on record", text: "Receipts, issues and adjustments are logged with time, quantity and balance." },
  { Icon: IconShield, title: "Built for your team", text: "Managers run purchasing and settings; staff receive and issue stock." },
];

const CHIPS = [
  { Icon: IconArrowDown, tone: "bg-ios-green", title: "Stock received", detail: "+120 USB-C Cable 1m", pos: "left-[4%] top-[58%]", delay: "0s" },
  { Icon: IconWarning, tone: "bg-ios-orange", title: "Low stock", detail: "HDMI Cable 2m · 12 left", pos: "right-[3%] top-[44%]", delay: "1.2s" },
  { Icon: IconDoc, tone: "bg-tint", title: "Order delivered", detail: "PO-2026-00001", pos: "right-[14%] bottom-[6%]", delay: "2.4s" },
];

/**
 * Branded side of the sign-in / sign-up screens: illustration with pointer parallax, floating
 * activity cards and a feature carousel. `compact` is the short banner shown on phones.
 */
export function AuthHero({ compact = false }: { compact?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (compact || paused) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 5000);
    return () => clearInterval(t);
  }, [compact, paused]);

  // Parallax: write the pointer position (-1…1) to CSS variables; no React re-render per move.
  function onPointerMove(e: PointerEvent) {
    const el = panel.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  }
  function onPointerLeave() {
    panel.current?.style.setProperty("--px", "0");
    panel.current?.style.setProperty("--py", "0");
  }

  const backdrop = (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(140deg,#0a2a8f_0%,#0a63e6_45%,#5856d6_100%)]" />
      <div className="auth-dots absolute inset-0 opacity-40" />
      <div className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-[#4fd1ff] opacity-30 blur-3xl" />
      <div className="absolute -right-24 -bottom-32 h-96 w-96 rounded-full bg-[#b36bff] opacity-30 blur-3xl" />
    </>
  );

  if (compact) {
    return (
      <div className="relative h-44 overflow-hidden lg:hidden" aria-hidden>
        {backdrop}
        <WarehouseIllustration className="absolute inset-x-0 -bottom-6 mx-auto h-52 w-auto" />
      </div>
    );
  }

  const current = SLIDES[slide]!;

  return (
    <aside
      ref={panel}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative hidden overflow-hidden text-white lg:flex lg:flex-col"
    >
      {backdrop}

      <div className="relative flex items-center gap-2.5 px-10 pt-9">
        <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white/15 ring-1 ring-white/25 backdrop-blur">
          <IconBox size={22} />
        </span>
        <span className="text-[20px] font-bold tracking-tight">StockKeeper</span>
      </div>

      <div className="relative px-10 pt-10">
        <h2 className="max-w-md text-[34px] leading-[1.15] font-bold tracking-tight">
          Inventory and purchasing, <span className="text-[#9fe6ff]">under control.</span>
        </h2>
        <p className="mt-3 max-w-md text-[16px] text-white/75">
          Track products, suppliers and every stock movement, all in one place.
        </p>
      </div>

      {/* illustration + floating activity cards */}
      <div className="relative mx-6 mt-4 flex-1">
        <WarehouseIllustration className="absolute inset-0 m-auto h-full max-h-[380px] w-full" />
        {CHIPS.map(({ Icon, tone, title, detail, pos, delay }) => (
          <div
            key={title}
            className={`auth-chip absolute ${pos} flex items-center gap-2.5 rounded-2xl bg-white/90 py-2 pr-4 pl-2 text-label shadow-[0_12px_30px_rgba(8,20,80,0.25)] backdrop-blur`}
            style={{ animationDelay: delay }}
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-[9px] text-white ${tone}`}>
              <Icon size={17} />
            </span>
            <span className="leading-tight">
              <span className="block text-[13px] font-semibold">{title}</span>
              <span className="block text-[12px] text-label-2">{detail}</span>
            </span>
          </div>
        ))}
      </div>

      {/* feature carousel */}
      <div
        className="relative mx-10 mb-9 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        aria-roledescription="carousel"
      >
        <div key={slide} className="flex animate-[ios-fade_500ms_ease-out] items-start gap-3" aria-live="polite">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white/15">
            <current.Icon size={19} />
          </span>
          <div>
            <p className="text-[15px] font-semibold">{current.title}</p>
            <p className="text-[14px] text-white/75">{current.text}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-1.5 pl-12">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setSlide(i)}
              aria-label={`Show: ${s.title}`}
              aria-current={i === slide}
              className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${i === slide ? "w-6 bg-white" : "w-1.5 bg-white/40 hover:bg-white/70"}`}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}
