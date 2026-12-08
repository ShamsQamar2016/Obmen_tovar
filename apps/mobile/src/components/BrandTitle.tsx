import { BRAND_CLIP } from "@obmen/shared";
import { useId } from "react";
import { Text, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors } from "../lib/theme";

/**
 * Брендимиз — икки учи айланма ўққа айланган скрепка (сайтдаги шакл).
 * `tile` — яшил юмалоқ квадрат ичида оқ скрепка (илова иконкаси каби); акс ҳолда фақат скрепка.
 */
export function BrandMark({ size = 28, tile = true, color = BRAND_CLIP.green }: { size?: number; tile?: boolean; color?: string }) {
  const gid = "bm" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const fg = tile ? "#fff" : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {tile && (
        <>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={BRAND_CLIP.greenLight} />
              <Stop offset="1" stopColor={BRAND_CLIP.green} />
            </LinearGradient>
          </Defs>
          <Rect width={100} height={100} rx={24} fill={`url(#${gid})`} />
        </>
      )}
      <G transform={BRAND_CLIP.transform(tile ? 0.58 : 0.72)}>
        {BRAND_CLIP.strokes.map((d) => (
          <Path key={d} d={d} fill="none" stroke={fg} strokeWidth={BRAND_CLIP.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {BRAND_CLIP.heads.map((d) => (
          <Path key={d} d={d} fill={fg} stroke={fg} strokeWidth={BRAND_CLIP.headStroke} strokeLinejoin="round" />
        ))}
      </G>
    </Svg>
  );
}

/** Бош экран сарлавҳаси: белги + Obmen Tovar (сайт сарлавҳаси каби). */
export function BrandTitle() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityRole="header" accessibilityLabel="Obmen Tovar">
      <BrandMark size={28} />
      <Text style={{ fontSize: 19, fontWeight: "800", color: colors.text }}>
        Obmen <Text style={{ color: colors.brand }}>Tovar</Text>
      </Text>
    </View>
  );
}
