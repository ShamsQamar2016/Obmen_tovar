import { useId } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors } from "../lib/theme";

/** Тепадан пастга ўтувчи ранг. `stops`: [жойи 0…1, ранг, шаффофлиги]. */
export function Fade({ stops }: { stops: [number, string, number?][] }) {
  const id = "fd" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([at, color, opacity = 1]) => (
            <Stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Кундузги осмон: сарлавҳа рангидан бошланиб, оқиш саҳифа рангига ўтади. Алмашув панеллари ва профил тепаси. */
export function Sky({ children, style, ...props }: ViewProps) {
  return (
    <View {...props} style={[{ backgroundColor: "#a9cfe3", overflow: "hidden" }, style]}>
      <Fade stops={[[0, "#7db7da"], [0.55, "#bcd8e6"], [1, "#e3ecf0"]]} />
      {children}
    </View>
  );
}

/** Алмашув белгиси: иккита ёй. */
export function SwapIcon({ size = 24, color = colors.ink }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M4 9.5A8 8 0 0 1 18.5 7M19 3v4.5h-4.5" />
        <Path d="M20 14.5A8 8 0 0 1 5.5 17M5 21v-4.5h4.5" />
      </Svg>
    </View>
  );
}
