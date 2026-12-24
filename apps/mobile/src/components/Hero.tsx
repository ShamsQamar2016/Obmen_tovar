import { router } from "expo-router";
import { memo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Display } from "./Display";
import { FILM_RATIO, Film } from "./Film";
import { Pressable } from "./Pressable";
import { Fade } from "./Sky";
import { Text } from "./Text";
import { Button } from "./ui";

/** Бош экран баннери: фотоаппарат, скрепка, қулоқчин ва велосипед тўхтамай, секин айланади. */
export const Hero = memo(function Hero({ active, onGift }: { active: boolean; onGift: () => void }) {
  const { t, lang } = useI18n();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 520);
  const film = w * FILM_RATIO;
  return (
    <View style={{ backgroundColor: colors.bg }}>
      {/* Осмон видео тепасининг рангигача ўтади, ундан пасти видео билан бир хил: видеонинг чети билинмайди. */}
      <View style={[StyleSheet.absoluteFill, { bottom: film + FILM_LIFT }]}>
        <Fade stops={[[0, colors.skyTop], [1, "#7cb6d9"]]} />
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: FILM_LIFT, height: film }}>
        <Fade stops={[[0, "#7cb6d9"], [0.5, "#b3d2e1"], [1, "#eff3f4"]]} />
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 14, alignItems: "center", zIndex: 1 }}>
        <Display accessibilityRole="header" size={Math.min(48, width * (lang === "oz" ? 0.093 : 0.1))} style={{ textAlign: "center" }}>
          {/* «Меняйте вещь на вещь»: охирги сўз ёлғиз қолмасин. */}
          {t("home.heroTitle").replace(" на ", " на\u00a0")}
        </Display>
        {/* «...ёки бир-бирингизга совға қилинг»: текин буюмлар бўлимини очади. */}
        <Pressable onPress={onGift} accessibilityRole="link" hitSlop={10} style={{ marginTop: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 16, textAlign: "center", textDecorationLine: "underline" }}>{t("home.heroGift")}</Text>
        </Pressable>
      </View>
      <View style={{ alignItems: "center", marginTop: -22 }}>
        <Film width={w} active={active} label={t("scene.hero")} />
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: -34, paddingBottom: FILM_LIFT - 18 }}>
        <Button title={t("home.ctaPost")} onPress={() => router.push("/new")} style={{ minHeight: 52 }} />
      </View>
    </View>
  );
});

/** Видео остида қоладиган жой: эълон бериш тугмасининг пастки ярми ва қидирув панели орасидаги бўшлиқ. */
const FILM_LIFT = 60;
