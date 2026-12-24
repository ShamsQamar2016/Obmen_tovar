import type { Lang } from "@obmen/shared";
import { useEffect, useState } from "react";
import { Animated, Easing, View, type ImageSourcePropType } from "react-native";
import { useI18n } from "../lib/i18n";
import { useReducedMotion } from "../lib/motion";
import { Display } from "./Display";

/** Қатор матни, эни (em) ва бўртма ҳарфларнинг расми. Сайт билан бир хил (apps/web/src/components/ReliefTitle.tsx). */
type Line = [text: string, width: number, img: ImageSourcePropType];
const LINES: Record<Lang, Line[]> = {
  uz: [["Буюмни буюмга", 8.142, require("../../assets/art/word-uz1.webp")], ["алмаштиринг", 6.771, require("../../assets/art/word-uz2.webp")]],
  oz: [["Buyumni buyumga", 9.067, require("../../assets/art/word-oz1.webp")], ["almashtiring", 5.972, require("../../assets/art/word-oz2.webp")]],
  ru: [["Меняйте", 4.397, require("../../assets/art/word-ru1.webp")], ["вещь на вещь", 6.939, require("../../assets/art/word-ru2.webp")]],
  en: [["Swap item", 5.192, require("../../assets/art/word-en1.webp")], ["for item", 3.827, require("../../assets/art/word-en2.webp")]],
  zh: [["以物换物", 4, require("../../assets/art/word-zh1.webp")]],
};
/** Расм ҳарфлардан шунча чиқиб туради (em): чапда, тепада, жами энига; расм ва қатор баландлиги. */
const BLEED = { left: 0.12, top: 0.1375, width: 0.46, height: 1.64, line: 1.1 };

/**
 * Бош экран сарлавҳаси: юзи тўқ, ёни пўлат, бўртиб турган ҳарфлар. Очилганда қаторма-қатор кўтарилади.
 * Матн таржимада ўзгарса ёки расм очилмаса, оддий сарлавҳа чиқади.
 */
export function ReliefTitle({ width }: { width: number }) {
  const { lang, t } = useI18n();
  const reduced = useReducedMotion();
  const [broken, setBroken] = useState(false);
  const [rise] = useState(() => new Animated.Value(0));
  const text = t("home.heroTitle");
  const lines = LINES[lang];
  const plain = broken || lines.map((l) => l[0]).join(lang === "zh" ? "" : " ") !== text;

  useEffect(() => {
    rise.setValue(reduced ? 1 : 0);
    if (!reduced) Animated.timing(rise, { toValue: 1, duration: 900, delay: 80, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [lang, reduced, rise]);

  if (plain) {
    return (
      <Display accessibilityRole="header" size={Math.min(48, width * 0.1)} style={{ textAlign: "center" }}>
        {text}
      </Display>
    );
  }
  const em = Math.min(72, (width - 34) / Math.max(...lines.map((l) => l[1])));
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text} style={{ alignItems: "center" }}>
      {lines.map(([line, w, img], i) => {
        const at = i * 0.25;
        return (
          <View key={line} style={{ width: w * em, height: BLEED.line * em }}>
            <Animated.Image
              source={img}
              fadeDuration={0}
              resizeMode="stretch"
              onError={() => setBroken(true)}
              style={{
                position: "absolute",
                left: -BLEED.left * em,
                top: -BLEED.top * em,
                width: (w + BLEED.width) * em,
                height: BLEED.height * em,
                opacity: rise.interpolate({ inputRange: [at, at + 0.5], outputRange: [0, 1], extrapolate: "clamp" }),
                transform: [{ translateY: rise.interpolate({ inputRange: [at, at + 0.75], outputRange: [em * 0.16, 0], extrapolate: "clamp" }) }],
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
