import { useId } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { colors } from "../lib/theme";

/** Яшил саҳна: бош экран баннери ва алмашув панеллари фони. */
export function Stage({ children, style, ...props }: ViewProps) {
  const id = "st" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View {...props} style={[{ backgroundColor: colors.stage, overflow: "hidden" }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.stage} />
            <Stop offset="0.62" stopColor="#077516" />
            <Stop offset="1" stopColor={colors.stageDeep} />
          </LinearGradient>
          <RadialGradient id={`${id}b`} cx="60" cy="45" rx="62" ry="46" fx="60" fy="45" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#18b230" stopOpacity="0.95" />
            <Stop offset="1" stopColor="#14a52a" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id}a)`} />
        <Rect width="100" height="100" fill={`url(#${id}b)`} />
      </Svg>
      {children}
    </View>
  );
}

/** Алмашув белгиси: айланма иккита ёй. */
export function SwapIcon({ size = 24, color = colors.sun }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M4 9.5A8 8 0 0 1 18.5 7M19 3v4.5h-4.5" />
        <Path d="M20 14.5A8 8 0 0 1 5.5 17M5 21v-4.5h4.5" />
      </Svg>
    </View>
  );
}
