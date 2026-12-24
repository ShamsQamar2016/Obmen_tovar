import { Text, type TextProps } from "react-native";
import { useI18n } from "../lib/i18n";
import { DISPLAY_FONT, colors } from "../lib/theme";

/** Сарлавҳа: учи юмалоқ, силлиқ қалин ҳарфлар (сайтдаги .display). Хитойча ҳарфлар бу шрифтда йўқ, у тилда тизим шрифти қалин ёзилади. */
export function Display({ size = 22, color = colors.text, style, ...props }: TextProps & { size?: number; color?: string }) {
  const { lang } = useI18n();
  const font = lang === "zh" ? { fontWeight: "800" as const, fontSize: size * 1.05, lineHeight: Math.round(size * 1.4) } : { fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: Math.round(size * 1.2) };
  return <Text maxFontSizeMultiplier={1.25} {...props} style={[{ color }, font, style]} />;
}
