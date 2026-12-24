import { TILES } from "@/lib/art";

/** Тоифа буюми расми (квадрат). Матн ёнида безак сифатида туради, шунинг учун экран ўқувчилардан яширин. */
export function Art({ id, className = "" }: { id: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={TILES[id] ?? TILES.other} alt="" aria-hidden width={320} height={320} loading="lazy" decoding="async" draggable={false} className={`select-none object-cover object-[50%_35%] ${className}`} />;
}
