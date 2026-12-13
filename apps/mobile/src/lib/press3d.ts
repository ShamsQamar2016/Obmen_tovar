import { useEffect, useRef } from "react";
import { Animated } from "react-native";

/**
 * Босганда 3D «ботиш»: элемент кичраяди, бироз пастга тушади ва олдинга эгилади, қўйиб юборилганда пружинадек қайтади.
 * depth — қанчалик кучли (1 — плитка, 0.5 — эълон карточкаси).
 */
export function usePress3D(depth = 1) {
  const p = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(p, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v ? 0 : 10 }).start();
  return {
    onPressIn: () => to(1),
    onPressOut: () => to(0),
    style: {
      transform: [
        { perspective: 600 },
        { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * depth] }) },
        { scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - 0.06 * depth] }) },
        { rotateX: p.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${10 * depth}deg`] }) },
      ],
    },
  };
}

/** Танланганда кўтарилиш: 0 → 1 пружина билан (юқорига чиқади ва бироз катталашади). */
export function useLift(on: boolean) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 9 }).start();
  }, [on, a]);
  return a;
}
