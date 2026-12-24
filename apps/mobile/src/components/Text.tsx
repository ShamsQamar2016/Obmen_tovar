import { createContext, useContext, type ComponentProps } from "react";
import { Text as RNText, TextInput as RNTextInput, StyleSheet, type StyleProp, type TextProps, type TextStyle } from "react-native";
import { useI18n } from "../lib/i18n";
import { FONTS } from "../lib/theme";

const Inside = createContext(false);

/** Энг қалини 600: сайтдаги каби, ундан қалини оғир кўринади. Қалинликни Onest'нинг ўша файлига айлантиради (Android бошқача қилса, қалин ҳарфни сунъий чизади). */
function face(weight: TextStyle["fontWeight"]): string {
  const n = weight === "bold" ? 700 : Number(weight) || 400;
  return FONTS[n >= 600 ? 600 : n >= 500 ? 500 : 400];
}

function fit(style: StyleProp<TextStyle>, nested: boolean): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  // Матн ичидаги матн қалинлиги айтилмаган бўлса, ташқарисиникини олади.
  if (nested && flat.fontWeight === undefined) return flat;
  return { ...flat, fontFamily: face(flat.fontWeight), fontWeight: undefined };
}

/** Иловадаги ҳамма ёзув: сайтдаги Onest шрифти. Хитойча ҳарфлар унда йўқ, у тилда телефоннинг ўз шрифти қолади. */
export function Text({ style, ...props }: TextProps) {
  const nested = useContext(Inside);
  const { lang } = useI18n();
  const text = <RNText {...props} style={lang === "zh" ? style : fit(style, nested)} />;
  return nested ? text : <Inside.Provider value>{text}</Inside.Provider>;
}

export function TextInput({ style, ...props }: ComponentProps<typeof RNTextInput>) {
  const { lang } = useI18n();
  return <RNTextInput {...props} style={lang === "zh" ? style : fit(style, false)} />;
}
