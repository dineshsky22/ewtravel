"use client";
// The rotating banner. It stops while the pointer or keyboard focus is on it, has a pause button,
// and does not move by itself for people who ask their device for less motion.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { makeT, type Locale } from "@/lib/i18n";

export type Banner = { id: string; title: string; text: string; image: string | null; href: string | null };
const EVERY_MS = 6000;

export function BannerCarousel({ banners, locale }: { banners: Banner[]; locale: Locale }) {
  const t = makeT(locale);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const many = banners.length > 1;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);
  useEffect(() => {
    if (!many || paused || held) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % banners.length), EVERY_MS);
    return () => clearInterval(timer);
  }, [many, paused, held, banners.length, index]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("Featured banners")}
      className="relative h-[22rem] overflow-hidden rounded-[2rem] bg-gradient-to-br from-sky-800 to-sky-950 text-white shadow-xl shadow-slate-900/10 sm:h-[26rem]"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {banners.map((b, i) => (
        <div
          key={b.id}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} / ${banners.length}`}
          inert={i !== index}
          className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${i === index ? "opacity-100" : "opacity-0"}`}
        >
          {b.image ? <Image src={b.image} alt="" fill sizes="100vw" preload={i === 0} className="object-cover" /> : null}
          {/* Keeps white text readable on any photo. */}
          {b.image ? <div className="absolute inset-0 bg-gradient-to-r from-sky-950/90 via-sky-950/55 to-sky-950/10" /> : null}
          <div className="relative flex h-full flex-col items-start justify-center gap-4 px-8 pb-14 sm:px-14">
            <h2 className="line-clamp-2 max-w-2xl font-display text-3xl font-semibold leading-[1.1] sm:text-5xl">{b.title}</h2>
            {b.text ? <p className="line-clamp-3 max-w-xl text-lg leading-relaxed text-white/85">{b.text}</p> : null}
            {b.href ? <Link href={b.href} className="rounded-full bg-orange-300 px-7 py-3 font-semibold text-sky-950 shadow-lg shadow-black/20 transition hover:bg-orange-200">{t("Find out more")}</Link> : null}
          </div>
        </div>
      ))}
      {many ? (
        <div className="absolute inset-x-0 bottom-5 flex items-center gap-1 px-6 sm:px-12">
          <ControlButton label={t(paused ? "Play banners" : "Pause banners")} onClick={() => setPaused((p) => !p)}>
            {paused ? <path d="M8 5l11 7-11 7z" fill="currentColor" /> : <path d="M8 5v14M16 5v14" />}
          </ControlButton>
          <ControlButton label={t("Previous")} onClick={() => setIndex((i) => (i - 1 + banners.length) % banners.length)}><path d="M15 5l-7 7 7 7" /></ControlButton>
          {banners.map((b, i) => (
            <button key={b.id} type="button" aria-label={t("Show banner {n}", { n: i + 1 })} aria-current={i === index} onClick={() => setIndex(i)} className="group p-2">
              <span className="block h-2 w-2 rounded-full bg-white/50 group-hover:bg-white group-aria-[current=true]:w-8 group-aria-[current=true]:bg-orange-300" />
            </button>
          ))}
          <ControlButton label={t("Next")} onClick={() => setIndex((i) => (i + 1) % banners.length)}><path d="M9 5l7 7-7 7" /></ControlButton>
        </div>
      ) : null}
    </section>
  );
}

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/20">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </button>
  );
}
