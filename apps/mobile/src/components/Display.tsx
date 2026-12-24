import { Text, type TextProps } from "react-native";
import { useI18n } from "../lib/i18n";
import { DISPLAY_FONT, colors } from "../lib/theme";

/** Сарлавҳа: зич, баланд ҳарфлар (сайтдаги .display). Хитойча ҳарфлар бу шрифтда йўқ, у тилда тизим шрифти қалин ёзилади. */
export function Display({ size = 28, color = colors.text, style, ...props }: TextProps & { size?: number; color?: string }) {
  const { lang } = useI18n();
  const font = lang === "zh" ? { fontWeight: "800" as const, fontSize: size * 0.86, lineHeight: size * 1.16 } : { fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: Math.round(size * 1.12) };
  return <Text maxFontSizeMultiplier={1.25} {...props} style={[{ color }, font, style]} />;
}
