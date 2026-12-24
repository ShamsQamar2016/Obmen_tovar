import { artSrc } from "@/lib/art";

/** 3D буюм расми. Матн ёнида безак сифатида туради, шунинг учун экран ўқувчилардан яширин. */
export function Art({ id, className = "", eager = false }: { id: string; className?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={artSrc(id)} alt="" aria-hidden width={192} height={192} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} className={`select-none object-contain ${className}`} />;
}
