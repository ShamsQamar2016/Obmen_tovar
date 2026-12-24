/*
 * Катталаштирилган расмнинг ҳисоби. Ўлчамлар экран нуқтасида, t — расм марказининг экран марказидан силжиши.
 * Қоида битта: бармоқ (ёки икки бармоқ ўртаси) остидаги жой доим бармоқ остида қолади.
 */
export interface Point {
  x: number;
  y: number;
}
export interface Pose extends Point {
  scale: number;
}
export interface Size {
  width: number;
  height: number;
}

export const MAX_SCALE = 5;
export const TAP_SCALE = 2.5;

/** Расмнинг экрандаги асл (катталашмаган) ўлчами: «contain» каби сиғдирилган. */
export function fitted(box: Size, image: Size | null): Size {
  if (!image || !image.width || !image.height) return box;
  const k = Math.min(box.width / image.width, box.height / image.height);
  return { width: image.width * k, height: image.height * k };
}

/** Расм четидан нарига сурилмайди; экрандан кичик томони ўртада туради. */
export function clampPose(p: Pose, box: Size, image: Size | null): Pose {
  const scale = Math.max(1, Math.min(MAX_SCALE, p.scale));
  const fit = fitted(box, image);
  const maxX = Math.max(0, (fit.width * scale - box.width) / 2);
  const maxY = Math.max(0, (fit.height * scale - box.height) / 2);
  return { scale, x: Math.max(-maxX, Math.min(maxX, p.x)) || 0, y: Math.max(-maxY, Math.min(maxY, p.y)) || 0 };
}

/** from ҳолатида бармоқ `at`да эди, ҳозир `now`да ва катталик scale: янги ҳолат. */
export function follow(from: Pose, at: Point, now: Point, scale: number, box: Size, image: Size | null): Pose {
  const k = Math.max(1, Math.min(MAX_SCALE, scale)) / from.scale;
  const cx = box.width / 2;
  const cy = box.height / 2;
  return clampPose({ scale, x: now.x - cx - (at.x - cx - from.x) * k, y: now.y - cy - (at.y - cy - from.y) * k }, box, image);
}
