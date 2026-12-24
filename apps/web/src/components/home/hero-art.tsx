"use client";
// The moving picture behind the homepage welcome: a turning globe with flight paths between EW Travel destinations.
// It is decoration only (hidden from screen readers) and stands still for people who ask their device for less motion.
import { useEffect, useRef } from "react";

const PINS = [
  { name: "Kuala Lumpur", x: 548, y: 318 },
  { name: "Bali", x: 590, y: 372 },
  { name: "Tokyo", x: 660, y: 214 },
  { name: "Makkah", x: 392, y: 262 },
];
const ROUTES = [
  { d: "M548 318 Q 640 150 660 214", dur: "7s" },
  { d: "M548 318 Q 450 170 392 262", dur: "8s" },
  { d: "M548 318 Q 600 330 590 372", dur: "5s" },
];
const STARS = [[60, 70], [150, 30], [250, 110], [330, 50], [740, 60], [770, 160], [120, 200], [700, 470], [210, 400], [40, 330], [470, 40], [620, 30]];

export function HeroArt() {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) svg.current?.pauseAnimations();
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_35%,var(--color-sky-700)_0%,var(--color-sky-900)_40%,var(--color-sky-950)_75%)]" />
      <div className="hero-aurora absolute right-[10%] top-[4%] h-80 w-80 rounded-full bg-orange-400/25 blur-3xl" />
      <div className="hero-aurora absolute -left-24 bottom-[10%] h-96 w-96 rounded-full bg-teal-400/10 blur-3xl [animation-delay:-8s]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]" />
      <div className="hero-cloud absolute left-[-20%] top-[14%] h-16 w-80 rounded-full bg-white/[0.06] blur-2xl" />
      <div className="hero-cloud absolute left-[-30%] top-[46%] h-20 w-[28rem] rounded-full bg-white/[0.05] blur-2xl [animation-delay:-18s] [animation-duration:60s]" />
      <div className="hero-cloud absolute left-[-25%] top-[70%] h-12 w-72 rounded-full bg-white/[0.06] blur-2xl [animation-delay:-35s]" />
      <svg ref={svg} viewBox="0 0 800 520" preserveAspectRatio="xMaxYMid meet" className="absolute inset-y-0 right-0 h-full w-full opacity-40 sm:opacity-70 lg:w-[68%] lg:opacity-100">
        <defs>
          <radialGradient id="hero-globe" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#2c5478" />
            <stop offset="60%" stopColor="#163252" />
            <stop offset="100%" stopColor="#08172b" />
          </radialGradient>
          <linearGradient id="hero-route" x1="0" x2="1">
            <stop offset="0%" stopColor="#ddba72" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ddba72" />
          </linearGradient>
          <clipPath id="hero-clip"><circle cx="540" cy="290" r="200" /></clipPath>
        </defs>

        {STARS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.8} fill="#fff">
            <animate attributeName="opacity" values="0.2;0.9;0.2" dur={`${3 + (i % 4)}s`} begin={`${i * 0.4}s`} repeatCount="indefinite" />
          </circle>
        ))}

        {/* Globe */}
        <circle cx="540" cy="290" r="214" fill="none" stroke="#ddba72" strokeOpacity="0.15" />
        <circle cx="540" cy="290" r="200" fill="url(#hero-globe)" />
        <g clipPath="url(#hero-clip)" fill="none" stroke="#96b3cc" strokeOpacity="0.25">
          {[-140, -70, 0, 70, 140].map((dy) => (
            <ellipse key={dy} cx="540" cy={290 + dy} rx={Math.sqrt(200 ** 2 - dy ** 2)} ry={Math.max(6, 22 - Math.abs(dy) / 10)} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse key={i} cx="540" cy="290" rx="200" ry="200">
              <animate attributeName="rx" values="200;0;200" dur="18s" begin={`${-i * 3}s`} repeatCount="indefinite" />
            </ellipse>
          ))}
        </g>
        <circle cx="540" cy="290" r="200" fill="none" stroke="#c4d5e5" strokeOpacity="0.35" />

        {/* Orbit ring */}
        <g className="hero-orbit">
          <ellipse cx="540" cy="290" rx="290" ry="70" fill="none" stroke="#ddba72" strokeOpacity="0.35" strokeDasharray="2 10" transform="rotate(-18 540 290)" />
        </g>

        {/* Flight paths with planes */}
        {ROUTES.map((r, i) => (
          <g key={i}>
            <path d={r.d} fill="none" stroke="url(#hero-route)" strokeWidth="1.6" strokeDasharray="5 7" strokeLinecap="round">
              <animate attributeName="stroke-dashoffset" values="0;-48" dur="2s" repeatCount="indefinite" />
            </path>
            <path d="M-7 -2.2 L4 -0.6 L8 0 L4 0.6 L-7 2.2 L-5 0 Z M-1 -0.6 L-4 -6 L-2 -6 L3 -0.5 Z M-1 0.6 L-4 6 L-2 6 L3 0.5 Z M-7 -1 L-9 -3.5 L-8 -3.5 L-5 -0.8 Z M-7 1 L-9 3.5 L-8 3.5 L-5 0.8 Z" fill="#fff">
              <animateMotion dur={r.dur} repeatCount="indefinite" rotate="auto" path={r.d} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur={r.dur} repeatCount="indefinite" />
            </path>
          </g>
        ))}

        {/* Destination pins */}
        {PINS.map((p, i) => (
          <g key={p.name}>
            <circle cx={p.x} cy={p.y} r="4" fill="none" stroke="#ddba72" strokeWidth="1.5">
              <animate attributeName="r" values="4;16" dur="2.4s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="2.4s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
            </circle>
            <circle cx={p.x} cy={p.y} r="4" fill="#ddba72" />
            <text x={p.x + 9} y={p.y - 8} fill="#f5ebd2" fontSize="11" fontWeight="600" letterSpacing="0.06em" className="font-sans">{p.name}</text>
          </g>
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-sky-950/80 to-transparent" />
    </div>
  );
}
