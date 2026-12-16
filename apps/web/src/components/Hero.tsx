"use client";

import { BRAND_CLIP } from "@obmen/shared";
import Link from "next/link";
import { freeHref } from "@/lib/links";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/*
 * Бош саҳифа баннери: «пластилин» (claymorphism) услуби, тўқ фон.
 * Орқада кўк ва қизил бўртма блоклар, ўртада сариқ саккизбурчак устида кўк скрепка,
 * атрофида айланма йўл бўйлаб рангли буюмлар. Ҳаммаси SVG — расм файли йўқ, 5 тилда ишлайди.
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

/** Чизиқли белгилар (24×24 катакда). */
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

// Айланма йўлдаги жойлари (градусда, 0° — ўнг томон, соат йўналишида) ва ранглари.
const ORBIT = [
  { icon: "phone", deg: 228, c: "#ec4899", d: "#9d174d" },
  { icon: "house", deg: 305, c: "#22c55e", d: "#15803d" },
  { icon: "laptop", deg: 10, c: "#3b82f6", d: "#1e40af" },
  { icon: "guitar", deg: 65, c: "#2563eb", d: "#1e3a8a" },
  { icon: "bike", deg: 165, c: "#8b5cf6", d: "#5b21b6" },
];
const CHEVRONS = [272, 338, 118, 200];

/** Юмалоқ бурчакли кўпбурчак (саккизбурчак ва ҳ.к.). */
function polygon(cx: number, cy: number, r: number, n: number, rot = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}


/** Рангли «пластилин» блок: остида қалинлик (тўқ), устида ёруғ юза ва ялтироқ. */
function Block({ x, y, w, h, rot, side, grad }: { x: number; y: number; w: number; h: number; rot: number; side: string; grad: string }) {
  return (
    <g transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y + 16} width={w} height={h} rx="40" fill="#000" opacity="0.35" filter="url(#hc-shadow)" />
      <rect x={x} y={y + 10} width={w} height={h} rx="40" fill={side} />
      <rect x={x} y={y} width={w} height={h} rx="40" fill={`url(#${grad})`} />
      <rect x={x + 14} y={y + 10} width={w - 28} height={h * 0.32} rx="28" fill="#fff" opacity="0.14" />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <filter id="hc-shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="8" />
      </filter>
      <linearGradient id="hc-blue" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b82f6" />
        <stop offset="1" stopColor="#1d4ed8" />
      </linearGradient>
      <linearGradient id="hc-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f43f5e" />
        <stop offset="1" stopColor="#dc2626" />
      </linearGradient>
      <linearGradient id="hc-yellow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fde047" />
        <stop offset="1" stopColor="#facc15" />
      </linearGradient>
      <linearGradient id="hc-clip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BRAND_CLIP.greenLight} />
        <stop offset="1" stopColor={BRAND_CLIP.green} />
      </linearGradient>
      <radialGradient id="hc-ball" cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
        <stop offset="1" stopColor="#000" stopOpacity="0.12" />
      </radialGradient>
    </defs>
  );
}

/*
 * Тезлик учун: катта шакллар битта ҳаракатсиз SVG'да (браузер уни бир марта чизади).
 * Сузиб юрадиган буюмлар алоҳида қатламлар: улар фақат transform билан силжийди,
 * шунинг учун браузер ҳеч нарсани қайта чизмайди.
 */
function Scene({ labels }: { labels: string[] }) {
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const BW = 120; // буюм қатламининг ўлчами (viewBox бирлигида)
  const BH = 112;
  const oct = polygon(CX, CY, 112, 8, 22.5);
  return (
    <div className="relative mx-auto w-full max-w-[540px]" style={{ aspectRatio: `${VB_W} / ${VB_H}` }} aria-hidden="true">
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="absolute inset-0 h-full w-full overflow-visible">
        <Defs />
        {/* Орқадаги кўк ва қизил блоклар */}
        <Block x={6} y={150} w={200} h={240} rot={-5} side="#1e3a8a" grad="hc-blue" />
        <Block x={330} y={100} w={200} h={270} rot={5} side="#991b1b" grad="hc-red" />

        {/* Айланма йўл */}
        <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.2" strokeDasharray="2 9" strokeLinecap="round" />
        {CHEVRONS.map((deg) => {
          const { x, y, t } = onOrbit(deg);
          const ang = (Math.atan2(RY * Math.cos(t), -RX * Math.sin(t)) * 180) / Math.PI;
          return (
            <path
              key={deg}
              transform={`translate(${x} ${y}) rotate(${ang})`}
              d="M-7 -5 L-2 0 L-7 5 M1 -5 L6 0 L1 5"
              fill="none"
              stroke="#facc15"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Ўртадаги сариқ саккизбурчак */}
        <polygon points={oct} transform="translate(0 18)" fill="#000" opacity="0.4" filter="url(#hc-shadow)" />
        <polygon points={oct} transform="translate(0 12)" fill="#ca8a04" stroke="#ca8a04" strokeWidth="26" strokeLinejoin="round" />
        <polygon points={oct} fill="url(#hc-yellow)" stroke="url(#hc-yellow)" strokeWidth="26" strokeLinejoin="round" />
        <ellipse cx={CX - 52} cy={CY - 62} rx="34" ry="16" transform={`rotate(-38 ${CX - 52} ${CY - 62})`} fill="#fff" opacity="0.35" />

        {/* Брендимиз скрепкаси (иконкадаги шакл) */}
        <g transform={`translate(${CX - 116} ${CY - 116}) scale(2.32)`}>
          <g transform="translate(1 3.5)">
            <path d={BRAND_CLIP.d} transform={BRAND_CLIP.transform} fill="#a16207" opacity="0.55" />
          </g>
          <path d={BRAND_CLIP.d} transform={BRAND_CLIP.transform} fill="url(#hc-clip)" />
        </g>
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
              <circle cx="60" cy="49" r="33" fill="#000" opacity="0.3" />
              <circle cx="60" cy="47" r="33" fill={o.d} />
              <circle cx="60" cy="41" r="33" fill={o.c} />
              <circle cx="60" cy="41" r="33" fill="url(#hc-ball)" />
              <g transform="translate(43 24) scale(1.42)" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[o.icon]}
              </g>
              {labels[i] && (
                <text x="60" y="98" textAnchor="middle" fontSize="15" fontWeight="600" fill="#fff" stroke="#16181d" strokeWidth="4" strokeOpacity="0.55" paintOrder="stroke">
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
      className="relative isolate mb-10 overflow-hidden rounded-[28px] text-white shadow-xl shadow-black/25"
      style={{ background: "radial-gradient(700px 460px at 75% 40%, #2b2f3a, transparent 65%), linear-gradient(160deg, #22252d 0%, #1a1c22 100%)" }}
    >
      {/* Телефонда тартиб: сарлавҳа → расм → матн ва тугмалар. Компьютерда: чапда матн, ўнгда расм. */}
      <div className="grid items-center gap-x-6 gap-y-4 px-6 py-9 sm:px-12 sm:py-12 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:gap-x-10">
        <div className="min-w-0 md:col-start-1 md:row-start-1 md:self-end">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/[.07] px-4 py-1.5 text-sm font-medium text-white/90 ring-1 ring-white/15">
            <BrandMark size={20} className="rounded-[5px]" />
            {t("home.badge").replace(/^📎\s*/, "")}
          </span>
          <h1 className="mt-6 text-[40px] font-extrabold leading-[1.06] tracking-tight sm:text-5xl xl:text-[50px]">
            {before}
            {after && <br className="hidden sm:block" />}
            <span className="xl:whitespace-nowrap">
              {at >= 0 && <span className="text-[#facc15]">{accent}</span>}
              {after}
            </span>
          </h1>
          {/* «...ёки бир-бирингизга совға қилинг»: текин буюмлар саҳифасига ҳавола (Google ҳам шу орқали топади). */}
          <Link href={freeHref("")} className="mt-3 inline-block text-xl font-bold text-[#facc15] hover:underline sm:text-2xl">
            {t("home.heroGift")}
          </Link>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">{p1}</p>
        </div>
        <div className="md:col-start-2 md:row-span-2 md:row-start-1">
          <Scene labels={t("home.orbit").split("|")} />
        </div>
        <div className="min-w-0 md:col-start-1 md:row-start-2 md:self-start">
          {p2 && <p className="max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">{p2}</p>}
          <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-4">
            <Link
              href={user ? "/items/new" : "/login?next=/items/new"}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-3.5 text-center text-sm font-semibold sm:text-base text-stone-900 shadow-[0_6px_0_#c9ccd3] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#c9ccd3] sm:px-6"
            >
              <span className="text-xl leading-none text-[#0d9511]">＋</span> {t("home.ctaPost")}
            </Link>
            <a
              href="#feed"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2f9a52] px-3 py-3.5 text-center text-sm font-semibold sm:text-base text-white shadow-[0_6px_0_#1d6b37] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#1d6b37] sm:px-6"
            >
              {t("home.ctaBrowse")} ↓
            </a>
            <Link
              href="/download"
              className="col-span-2 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#facc15] px-3 py-3.5 text-center text-sm font-bold text-stone-900 shadow-[0_6px_0_#b48c07] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#b48c07] sm:px-6 sm:text-base"
            >
              <span className="text-2xl leading-none" aria-hidden>📱</span> {t("home.ctaApp")}
            </Link>
          </div>
          <p className="mt-5 inline-flex max-w-full items-center gap-2 rounded-xl bg-white/[.06] px-3.5 py-2 text-sm text-white/80 ring-1 ring-white/10">
            {t("home.example")}
          </p>
        </div>
      </div>
    </section>
  );
}
