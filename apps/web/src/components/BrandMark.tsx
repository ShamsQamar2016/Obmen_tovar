import { BRAND_CLIP } from "@obmen/shared";
import { useId } from "react";

/**
 * Бренд белгиси. `tile` — яшил юмалоқ квадрат ичида оқ скрепка (илова иконкаси каби);
 * акс ҳолда фақат скрепканинг ўзи `color` рангида.
 */
export function BrandMark({ size = 32, tile = true, color = BRAND_CLIP.green, className = "", title }: { size?: number; tile?: boolean; color?: string; className?: string; title?: string }) {
  const gid = useId();
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      {tile && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={BRAND_CLIP.greenLight} />
              <stop offset="0.45" stopColor={BRAND_CLIP.greenMid} />
              <stop offset="1" stopColor={BRAND_CLIP.green} />
            </linearGradient>
          </defs>
          <rect width="100" height="100" rx="24" fill={`url(#${gid})`} />
        </>
      )}
      <g transform={tile ? undefined : "translate(50 50) scale(1.2) translate(-50 -50)"}>
        <path fill={tile ? "#fff" : color} transform={BRAND_CLIP.transform} d={BRAND_CLIP.d} />
      </g>
    </svg>
  );
}
