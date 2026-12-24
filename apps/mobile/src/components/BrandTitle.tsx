import { BRAND_CLIP } from "@obmen/shared";
import { useId } from "react";
import { Text, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { DISPLAY_FONT, colors } from "../lib/theme";

/**
 * Брендимиз — икки учи айланма ўққа айланган скрепка (сайтдаги шакл).
 * `tile` — яшил юмалоқ квадрат ичида оқ скрепка (илова иконкаси каби); акс ҳолда фақат скрепка.
 */
export function BrandMark({ size = 28, tile = true, color = BRAND_CLIP.green }: { size?: number; tile?: boolean; color?: string }) {
  const gid = "bm" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {tile && (
        <>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={BRAND_CLIP.greenLight} />
              <Stop offset="0.45" stopColor={BRAND_CLIP.greenMid} />
              <Stop offset="1" stopColor={BRAND_CLIP.green} />
            </LinearGradient>
          </Defs>
          <Rect width={100} height={100} rx={24} fill={`url(#${gid})`} />
        </>
      )}
      <G transform={tile ? undefined : "translate(50 50) scale(1.2) translate(-50 -50)"}>
        <Path fill={tile ? "#fff" : color} transform={BRAND_CLIP.transform} d={BRAND_CLIP.d} />
      </G>
    </Svg>
  );
}

/** Бош экран сарлавҳаси: белги + Almashaman (сайт сарлавҳаси каби). */
export function BrandTitle() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityRole="header" accessibilityLabel="Almashaman">
      <BrandMark size={32} />
      <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 20, lineHeight: 26, color: colors.text }}>
        Almash<Text style={{ color: colors.brand }}>aman</Text>
      </Text>
    </View>
  );
}
