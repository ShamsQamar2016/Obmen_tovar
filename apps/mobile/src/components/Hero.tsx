import { memo, useCallback, useRef, useState } from "react";
import { Animated, Text, View, useWindowDimensions } from "react-native";
import { useI18n } from "../lib/i18n";
import { useReducedMotion } from "../lib/motion";
import { colors } from "../lib/theme";
import { Display } from "./Display";
import { Pressable } from "./Pressable";
import { Stage, SwapIcon } from "./Stage";
import { Confetti, LAST_STEP, SwapStage, type SwapStageApi } from "./SwapStage";

/**
 * Бош экран баннери: алмашувнинг ўзи. Супада иккита буюм, тугма босилса ёки супа сурилса — жой алмашади,
 * ҳар алмашувда буюм каттароғига айланади: скрепкадан уйгача.
 */
export const Hero = memo(function Hero({ active, onGift }: { active: boolean; onGift: () => void }) {
  const { t, lang } = useI18n();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const stage = useRef<SwapStageApi>(null);
  const [turn] = useState(() => new Animated.Value(0));
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const goods = t("scene.goods").split("|");
  const done = step >= LAST_STEP;
  const w = Math.min(width * 0.86, 420);
  const onStep = useCallback((s: number) => setStep(s), []);
  const onBusy = useCallback((b: boolean) => setBusy(b), []);

  return (
    <Stage style={{ paddingTop: 16, paddingBottom: 46 }}>
      <View style={{ paddingHorizontal: 16 }}>
        <Display accessibilityRole="header" size={Math.min(50, width * (lang === "oz" ? 0.1 : 0.108))} color="#fff">
          {t("home.heroTitle")}
        </Display>
        {/* «...ёки бир-бирингизга совға қилинг»: текин буюмлар бўлимини очади. */}
        <Pressable onPress={onGift} accessibilityRole="link" hitSlop={8} style={{ alignSelf: "flex-start", marginTop: 2 }}>
          <Text style={{ color: colors.sun, fontSize: 16, fontWeight: "700", textDecorationLine: "underline" }}>{t("home.heroGift")}</Text>
        </Pressable>
      </View>

      <View style={{ alignItems: "center", marginTop: 2 }}>
        <SwapStage ref={stage} width={w} active={active} alt={t("scene.alt")} turn={turn} onStep={onStep} onBusy={onBusy} />
        {done && !reduced && <Confetti width={width} height={w * 0.9} />}
      </View>

      {/* Чапда — сизники, ўнгда — эвазига; ўртадаги тугма супанинг олдида туради. */}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, paddingHorizontal: 8, marginTop: -w * 0.1 }}>
        <Side caption={t("scene.mine")} name={goods[step]} />
        <Pressable
          onPress={() => stage.current?.next()}
          accessibilityRole="button"
          accessibilityState={{ busy }}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            height: 50,
            paddingHorizontal: 16,
            marginBottom: 14,
            borderRadius: 25,
            backgroundColor: colors.ink,
            borderBottomWidth: pressed ? 1 : 4,
            borderBottomColor: "#000a03",
            transform: [{ translateY: pressed ? 2 : 0 }],
          })}
        >
          <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1150], outputRange: ["0deg", "180deg"], extrapolate: "clamp" }) }] }}>
            <SwapIcon size={22} />
          </Animated.View>
          <Text maxFontSizeMultiplier={1.15} style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>{t(done ? "scene.again" : "scene.swap")}</Text>
        </Pressable>
        {done ? <Side name={t("scene.done")} sun /> : <Side caption={t("scene.offer")} name={goods[step + 1]} />}
      </View>
    </Stage>
  );
});

function Side({ caption, name, sun }: { caption?: string; name: string; sun?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
      {caption ? <Text style={{ color: "rgba(255,255,255,0.88)", fontSize: 13 }}>{caption}</Text> : null}
      <Display size={sun ? 15 : 17} color={sun ? colors.sun : "#fff"} numberOfLines={sun ? 3 : 1} adjustsFontSizeToFit={!sun} style={{ textAlign: "center" }}>
        {name}
      </Display>
    </View>
  );
}
