import { DEFAULT_LANG, type Lang } from "@obmen/shared";
import { Linking, View } from "react-native";
import { WEB_URL } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

/** Сайтдаги ҳуқуқий саҳифа, илова тилида очилади. */
export const legalUrl = (page: "privacy" | "terms", lang: Lang) => `${WEB_URL}/${page}${lang === DEFAULT_LANG ? "" : `?lang=${lang}`}`;

/** Махфийлик сиёсати ва фойдаланиш шартлари (Google Play ҳам иловада кўриниб туришини сўрайди). */
export function LegalLinks() {
  const { t, lang } = useI18n();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 18, rowGap: 4, marginTop: 18 }}>
      {(["privacy", "terms"] as const).map((page) => (
        <Pressable key={page} onPress={() => void Linking.openURL(legalUrl(page, lang))} accessibilityRole="link" hitSlop={8} style={{ padding: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 13, textDecorationLine: "underline" }}>{t(`legal.${page}`)}</Text>
        </Pressable>
      ))}
    </View>
  );
}
