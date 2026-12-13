import type { PointerEvent } from "react";

/**
 * Сичқонча устида турганда элементни 3D қийшайтиради: --rx/--ry CSS ўзгарувчиларини ёзади,
 * элемент эса [transform:perspective(...)_rotateX(var(--rx))_rotateY(var(--ry))] билан қийшаяди.
 * Телефонда (бармоқ) ишламайди — у ерда босиш эффекти етарли.
 */
export function tiltHandlers(max = 10) {
  return {
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (e.pointerType !== "mouse") return;
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--rx", `${(-y * max).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${(x * max).toFixed(2)}deg`);
    },
    onPointerLeave(e: PointerEvent<HTMLElement>) {
      e.currentTarget.style.setProperty("--rx", "0deg");
      e.currentTarget.style.setProperty("--ry", "0deg");
    },
  };
}

/** Қийшайиш учун умумий класс (ҳаракатни камайтириш созламаси ёқилган бўлса — ўчади). */
export const TILT_CLASS =
  "[transform:perspective(700px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] motion-reduce:[transform:none] [transform-style:preserve-3d]";
