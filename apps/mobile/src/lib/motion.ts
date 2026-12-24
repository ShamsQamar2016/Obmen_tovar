import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Телефонда «ҳаракатни камайтириш» ёқилганми. */
export function useReducedMotion(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setOn(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}

/** «🔄 Алмашув» → «Алмашув»: ёнида 3D белги турган жойда матндаги белги такрорланмасин. */
export const plain = (s: string): string => s.replace(/^[^\p{L}\p{N}«“"]+/u, "").replace(/[^\p{L}\p{N}»”".!?)…]+$/u, "");
