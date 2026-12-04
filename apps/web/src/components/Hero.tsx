"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/*
 * Бош саҳифа баннери: тўқ кўк-бинафша фон, тўр чизиқлар, неон ёғду.
 * Ўртада ҳалқалар ичидаги скрепка, атрофида айланма йўл бўйлаб буюмлар.
 * Ҳаммаси SVG — расм файли йўқ, 5 тилда ишлайди.
 */

const VB_W = 540;
const VB_H = 470;
const CX = 265;
const CY = 235;
const RX = 205;
const RY = 170;

const onOrbit = (deg: number) => {
  const t = (deg * Math.PI) / 180;
  return { x: CX + RX * Math.cos(t), y: CY + RY * Math.sin(t), t };
};

/** Неон чизиқли белгилар (24×24 катакда). */
const ICONS: Record<string, React.ReactNode> = {
  phone: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </>
  ),
  house: <path d="M3.5 11 12 4l8.5 7v9a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z" />,
  laptop: (
    <>
      <rect x="4.5" y="5" width="15" height="10" rx="1.5" />
      <path d="M2.5 19h19" />
    </>
  ),
  guitar: (
    <>
      <path d="m11.9 12.1 4.51-4.51" />
      <path d="M20.1 2.3a1 1 0 0 0-1.4 0l-1.11 1.11A2 2 0 0 0 17 4.83v1.34a2 2 0 0 1-.59 1.41A2 2 0 0 1 17.83 7h1.34a2 2 0 0 0 1.41-.59L21.7 5.3a1 1 0 0 0 0-1.4z" />
      <path d="m6 16 2 2" />
      <path d="M8.2 9.9C8.7 8.8 9.8 8 11 8c2.8 0 5 2.2 5 5 0 1.2-.8 2.3-1.9 2.8l-.9.4A2 2 0 0 0 12 18a4 4 0 0 1-4 4c-3.3 0-6-2.7-6-6a4 4 0 0 1 4-4 2 2 0 0 0 1.8-1.2z" />
    </>
  ),
  bike: (
    <>
      <circle cx="18.5" cy="17.5" r="3.5" />
      <circle cx="5.5" cy="17.5" r="3.5" />
      <circle cx="15" cy="5" r="1" />
      <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
    </>
  ),
};

// Айланма йўлдаги жойлари (градусда, 0° — ўнг томон, соат йўналишида).
const ORBIT = [
  { icon: "phone", deg: 228 },
  { icon: "house", deg: 305 },
  { icon: "laptop", deg: 10 },
  { icon: "guitar", deg: 65 },
  { icon: "bike", deg: 165 },
];
const CHEVRONS = [272, 338, 118, 200];

// Ёруғ нуқталар (боке): ҳар сафар бир хил жойда бўлиши учун оддий кетма-кетлик.
const BOKEH = (() => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const colors = ["#f472b6", "#a78bfa", "#60a5fa", "#fb923c"];
  return Array.from({ length: 26 }, (_, i) => ({
    x: rnd() * VB_W,
    y: rnd() * VB_H,
    r: 1 + rnd() * 3.5,
    o: 0.25 + rnd() * 0.55,
    c: colors[i % colors.length],
  }));
})();

function ring(cx: number, cy: number, rx: number, ry: number, half: "back" | "front") {
  return half === "back"
    ? `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`
    : `M${cx + rx} ${cy} A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}`;
}

function Rings({ half }: { half: "back" | "front" }) {
  const o = half === "back" ? 0.45 : 1;
  return (
    <g filter="url(#hn-glow)" opacity={o}>
      <path d={ring(CX, CY - 6, 122, 30, half)} transform={`rotate(-12 ${CX} ${CY})`} fill="none" stroke="#ff3d5a" strokeWidth="4" strokeLinecap="round" />
      <path d={ring(CX, CY + 26, 112, 26, half)} transform={`rotate(-7 ${CX} ${CY})`} fill="none" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

/** Ёғду филтрлари: битта жойда, ҳамма SVG'лар url(#...) орқали ишлатади. */
function Filters() {
  return (
    <defs>
      <filter id="hn-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="hn-soft" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
      <linearGradient id="hn-clip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffb4c2" />
        <stop offset="0.45" stopColor="#ff3d5a" />
        <stop offset="1" stopColor="#b3122e" />
      </linearGradient>
      <radialGradient id="hn-core">
        <stop offset="0" stopColor="#ff3d5a" stopOpacity="0.55" />
        <stop offset="0.5" stopColor="#a21caf" stopOpacity="0.2" />
        <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hn-bubble" cx="0.35" cy="0.3">
        <stop offset="0" stopColor="#c4b5fd" stopOpacity="0.35" />
        <stop offset="1" stopColor="#4c1d95" stopOpacity="0.15" />
      </radialGradient>
    </defs>
  );
}

/*
 * Тезлик учун: ҳамма оғир ёғдулар битта ҳаракатсиз SVG'да (браузер уни бир марта чизади).
 * Сузиб юрадиган шарлар эса алоҳида қатламлар: улар фақат transform билан силжийди,
 * шунинг учун браузер ҳеч нарсани қайта чизмайди.
 */
function Scene({ labels }: { labels: string[] }) {
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const BW = 120; // шар қатламининг ўлчами (viewBox бирлигида)
  const BH = 112;
  return (
    <div className="relative mx-auto w-full max-w-[540px]" style={{ aspectRatio: `${VB_W} / ${VB_H}` }} aria-hidden="true">
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="absolute inset-0 h-full w-full overflow-visible">
        <Filters />
        {BOKEH.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.c} opacity={b.o} filter="url(#hn-soft)" />
        ))}

        {/* Марказдаги ёғду */}
        <circle cx={CX} cy={CY} r="190" fill="url(#hn-core)" />

        {/* Айланма йўл */}
        <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="#f9a8d4" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="1 9" strokeLinecap="round" />
        {CHEVRONS.map((deg) => {
          const { x, y, t } = onOrbit(deg);
          const ang = (Math.atan2(RY * Math.cos(t), -RX * Math.sin(t)) * 180) / Math.PI;
          return (
            <g key={deg} transform={`translate(${x} ${y}) rotate(${ang})`} filter="url(#hn-glow)">
              <path d="M-7 -5 L-2 0 L-7 5 M1 -5 L6 0 L1 5" fill="none" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        })}

        {/* Скрепка ва ҳалқалар */}
        <Rings half="back" />
        <g transform={`translate(${CX} ${CY}) rotate(24) scale(0.6) translate(-110 -205)`}>
          <path
            d="M80 120 V290 a30 30 0 0 0 60 0 V80 a50 50 0 0 0 -100 0 V310 a70 70 0 0 0 140 0 V120"
            fill="none"
            stroke="url(#hn-clip)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#hn-glow)"
          />
          <path
            d="M80 120 V290 a30 30 0 0 0 60 0 V80 a50 50 0 0 0 -100 0 V310 a70 70 0 0 0 140 0 V120"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.55"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(-3 -3)"
          />
        </g>
        <Rings half="front" />
      </svg>

      {/* Буюмлар: ҳар бири алоҳида қатлам */}
      {ORBIT.map((o, i) => {
        const { x, y } = onOrbit(o.deg);
        return (
          <div
            key={o.icon}
            className="hero-float absolute"
            style={{
              left: pct(x - BW / 2, VB_W),
              top: pct(y - 42, VB_H),
              width: pct(BW, VB_W),
              height: pct(BH, VB_H),
              animationDelay: `${i * 0.45}s`,
            }}
          >
            <svg viewBox={`0 0 ${BW} ${BH}`} className="h-full w-full overflow-visible">
              <circle cx="60" cy="42" r="38" fill="#7c3aed" opacity="0.25" filter="url(#hn-soft)" />
              <circle cx="60" cy="42" r="34" fill="url(#hn-bubble)" stroke="#e9d5ff" strokeOpacity="0.35" strokeWidth="1.5" />
              <g
                transform="translate(42 24) scale(1.5)"
                fill="none"
                stroke="#ff5fd2"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#hn-glow)"
              >
                {ICONS[o.icon]}
              </g>
              {labels[i] && (
                <text x="60" y="98" textAnchor="middle" fontSize="15" fontWeight="500" fill="#fff" fillOpacity="0.9">
                  {labels[i]}
                </text>
              )}
            </svg>
          </div>
        );
      })}
    </div>
  );
}

export function Hero() {
  const { user } = useAuth();
  const { t } = useI18n();
  const title = t("home.heroTitle");
  const accent = t("home.heroAccent");
  const at = title.indexOf(accent);
  const before = at >= 0 ? title.slice(0, at) : title;
  const after = at >= 0 ? title.slice(at + accent.length) : "";
  // Матнни иккита хатбошига бўламиз: биринчи гап ва қолгани.
  const text = t("home.heroText");
  const cut = text.search(/[.。]\s*/);
  const p1 = cut > 0 ? text.slice(0, cut + 1) : text;
  const p2 = cut > 0 ? text.slice(cut + 1).trim() : "";

  return (
    <section
      className="relative isolate mb-10 overflow-hidden rounded-[28px] text-white shadow-2xl shadow-indigo-950/40"
      style={{
        background:
          "radial-gradient(620px 420px at 78% 42%, rgba(147,51,234,.38), transparent 62%), radial-gradient(380px 300px at 70% 62%, rgba(239,68,68,.22), transparent 60%), linear-gradient(120deg, #070a24 0%, #0c1140 52%, #1c0a3c 100%)",
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_60%_45%,black,transparent_75%)]"
        style={{
          backgroundImage: "linear-gradient(rgba(129,140,248,.10) 1px, transparent 1px), linear-gradient(90deg, rgba(129,140,248,.10) 1px, transparent 1px)",
          backgroundSize: "46px 46px",
        }}
      />
      <div className="grid items-center gap-6 px-6 py-9 sm:px-12 sm:py-12 md:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-4 py-1.5 text-sm font-medium text-white/90 ring-1 ring-white/20">
            <svg viewBox="0 0 24 24" className="h-4 w-4 -rotate-45" fill="none" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M9 7v9a3 3 0 0 0 6 0V5a4.5 4.5 0 0 0-9 0v11a6 6 0 0 0 12 0V7" />
            </svg>
            {t("home.badge").replace(/^📎\s*/, "")}
          </span>
          <h1 className="mt-6 text-[40px] font-extrabold leading-[1.06] tracking-tight sm:text-5xl xl:text-[52px]">
            {before}
            {after && <br className="hidden sm:block" />}
            <span className="xl:whitespace-nowrap">
              {at >= 0 && (
                <span className="bg-gradient-to-r from-[#ffb020] to-[#ff7a1a] bg-clip-text text-transparent drop-shadow-[0_0_22px_rgba(255,140,40,.55)]">{accent}</span>
              )}
              {after}
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">{p1}</p>
          {p2 && <p className="mt-3 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">{p2}</p>}
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href={user ? "/items/new" : "/login?next=/items/new"}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#ef3b2d] to-[#ff7a1a] px-6 py-3.5 font-semibold text-white shadow-[0_0_32px_rgba(255,100,40,.45)] transition hover:-translate-y-0.5 hover:shadow-[0_0_44px_rgba(255,100,40,.6)]"
            >
              <span className="text-xl leading-none">＋</span> {t("home.ctaPost")}
            </Link>
            <a
              href="#feed"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/[.04] px-6 py-3.5 font-semibold text-white ring-1 ring-indigo-400/70 shadow-[0_0_26px_rgba(129,140,248,.35)] transition hover:bg-white/10"
            >
              {t("home.ctaBrowse")} ↓
            </a>
          </div>
        </div>
        <Scene labels={t("home.orbit").split("|")} />
      </div>
    </section>
  );
}
