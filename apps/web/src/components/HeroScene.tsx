/**
 * Бош саҳифа баннери: шом пайтидаги манзара. Йўл бўйлаб алмашув босқичлари
 * (скрепкадан бошлаб) ва охирида чироғи ёниқ уй. Ҳаммаси SVG, расм файли керак эмас.
 */

type P = [number, number];

/** Нуқталардан силлиқ эгри чизиқ (Catmull-Rom → Bézier). */
function smooth(pts: P[]): string {
  const f = (n: number) => Math.round(n * 10) / 10;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const W = 1200;
const H = 520;
const land = (pts: P[]) => `${smooth(pts)} L${W} ${H} L0 ${H} Z`;

const MID_HILLS = land([[0, 395], [180, 360], [380, 385], [560, 350], [720, 330], [860, 350], [1000, 318], [1200, 330]]);
const FRONT = land([[0, 470], [200, 455], [420, 480], [600, 455], [760, 430], [900, 395], [1020, 340], [1112, 300], [1200, 312]]);
const MOUNTAINS = "M0 380 L120 300 L220 350 L340 268 L470 338 L560 296 L680 350 L770 286 L900 338 L1010 278 L1120 330 L1200 300 L1200 520 L0 520 Z";

/** Алмашув босқичлари йўл бўйида; охири — уй. */
const STOPS: P[] = [[640, 478], [730, 440], [815, 452], [895, 412], [970, 378], [1040, 350]];
const HOUSE: P = [1112, 300];
const ROAD = smooth([[560, 560], ...STOPS, [HOUSE[0] - 4, HOUSE[1] + 2]]);

// Юлдузлар: ҳар сафар бир хил жойда бўлиши учун оддий псевдо-тасодифий кетма-кетлик.
const STARS = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: 42 }, () => ({ x: rnd() * W, y: rnd() * 210, r: 0.6 + rnd() * 1.4, o: 0.35 + rnd() * 0.6 }));
})();

export function HeroScene({ emojis, className = "" }: { emojis: string[]; className?: string }) {
  const [hx, hy] = HOUSE;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1026" />
          <stop offset="0.36" stopColor="#312e81" />
          <stop offset="0.56" stopColor="#9d2b6b" />
          <stop offset="0.67" stopColor="#f0643c" />
          <stop offset="0.78" stopColor="#fbbf24" />
        </linearGradient>
        <radialGradient id="hs-sun">
          <stop offset="0" stopColor="#fffbeb" />
          <stop offset="0.55" stopColor="#fde68a" />
          <stop offset="1" stopColor="#fbbf24" />
        </radialGradient>
        <radialGradient id="hs-glow">
          <stop offset="0" stopColor="#fbbf24" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#0b1026" />
        </linearGradient>
        <filter id="hs-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0b1026" floodOpacity="0.45" />
        </filter>
      </defs>

      <rect width={W} height={H} fill="url(#hs-sky)" />
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} className="hero-twinkle" style={{ animationDelay: `${(i % 7) * 0.6}s` }} />
      ))}

      {/* Ботаётган қуёш */}
      <circle cx="860" cy="330" r="170" fill="url(#hs-glow)" />
      <circle cx="860" cy="330" r="58" fill="url(#hs-sun)" />

      <path d={MOUNTAINS} fill="#312e81" opacity="0.55" />
      <path d={MID_HILLS} fill="#4c1d95" opacity="0.9" />
      <path d={FRONT} fill="url(#hs-front)" />

      {/* Йўл */}
      <path d={ROAD} fill="none" stroke="#fde68a" strokeOpacity="0.14" strokeWidth="16" strokeLinecap="round" />
      <path d={ROAD} fill="none" stroke="#fde68a" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="2 12" className="hero-road" />

      {/* Уй */}
      <circle cx={hx} cy={hy - 20} r="80" fill="url(#hs-glow)" />
      <g filter="url(#hs-shadow)">
        <rect x={hx + 12} y={hy - 58} width="8" height="16" fill="#0f0a2e" />
        <polygon points={`${hx - 34},${hy - 32} ${hx},${hy - 62} ${hx + 34},${hy - 32}`} fill="#0f0a2e" />
        <rect x={hx - 26} y={hy - 34} width="52" height="36" rx="2" fill="#1a1440" />
        <rect x={hx - 19} y={hy - 25} width="10" height="10" rx="1.5" fill="#fbbf24" />
        <rect x={hx + 9} y={hy - 25} width="10" height="10" rx="1.5" fill="#fbbf24" />
        <rect x={hx - 5} y={hy - 16} width="10" height="18" rx="1.5" fill="#fcd34d" />
      </g>

      {/* Алмашув босқичлари */}
      {STOPS.map(([x, y], i) =>
        emojis[i] ? (
          <g key={i} className="hero-float" style={{ animationDelay: `${i * 0.35}s` }} filter="url(#hs-shadow)">
            <circle cx={x} cy={y} r="22" fill="#fff" />
            <circle cx={x} cy={y} r="22" fill="none" stroke="#fbbf24" strokeOpacity="0.7" strokeWidth="2" />
            <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize="21">
              {emojis[i]}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );
}
