import type { TextProps } from "react-native";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Text } from "./Text";

/** Сарлавҳа: текис, зич, лекин ҳарфлар бир-бирига тегмайди (сайтдаги .display). */
export function Display({ size = 22, color = colors.text, style, ...props }: TextProps & { size?: number; color?: string }) {
  const { lang } = useI18n();
  const zh = lang === "zh";
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...props}
      style={[{ color, fontWeight: "600", fontSize: size, lineHeight: Math.round(size * (zh ? 1.28 : 1.16)), letterSpacing: zh ? 0 : -0.02 * size }, style]}
    />
  );
}
