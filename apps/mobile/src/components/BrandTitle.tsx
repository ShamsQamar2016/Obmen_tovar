import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "../lib/theme";

/** Брендимиз — скрепка (сайтдаги ва илова иконкасидаги шакл). */
const CLIP_D = "M80 120 V290 a30 30 0 0 0 60 0 V80 a50 50 0 0 0 -100 0 V310 a70 70 0 0 0 140 0 V120";

export function ClipIcon({ size = 26, color = colors.brand }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400">
      <Path
        d={CLIP_D}
        transform="translate(200 200) rotate(30) scale(0.95) translate(-110 -205)"
        fill="none"
        stroke={color}
        strokeWidth={34}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Бош экран сарлавҳаси: 📎 Obmen Tovar (сайт сарлавҳаси каби). */
export function BrandTitle() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }} accessibilityRole="header" accessibilityLabel="Obmen Tovar">
      <ClipIcon />
      <Text style={{ fontSize: 19, fontWeight: "800", color: colors.text }}>
        Obmen <Text style={{ color: colors.brand }}>Tovar</Text>
      </Text>
    </View>
  );
}
