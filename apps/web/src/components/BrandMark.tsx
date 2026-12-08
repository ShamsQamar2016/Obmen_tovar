import { BRAND_CLIP } from "@obmen/shared";
import { useId } from "react";

/**
 * Бренд белгиси. `tile` — яшил юмалоқ квадрат ичида оқ скрепка (илова иконкаси каби);
 * акс ҳолда фақат скрепканинг ўзи `color` рангида.
 */
export function BrandMark({ size = 32, tile = true, color = BRAND_CLIP.green, className = "", title }: { size?: number; tile?: boolean; color?: string; className?: string; title?: string }) {
  const gid = useId();
  const fg = tile ? "#fff" : color;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      {tile && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={BRAND_CLIP.greenLight} />
              <stop offset="1" stopColor={BRAND_CLIP.green} />
            </linearGradient>
          </defs>
          <rect width="100" height="100" rx="24" fill={`url(#${gid})`} />
        </>
      )}
      <g transform={BRAND_CLIP.transform(tile ? 0.58 : 0.72)}>
        {BRAND_CLIP.strokes.map((d) => (
          <path key={d} d={d} fill="none" stroke={fg} strokeWidth={BRAND_CLIP.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {BRAND_CLIP.heads.map((d) => (
          <path key={d} d={d} fill={fg} stroke={fg} strokeWidth={BRAND_CLIP.headStroke} strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
}
