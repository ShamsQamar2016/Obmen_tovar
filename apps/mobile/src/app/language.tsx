import { LANGS, LANG_NAMES } from "@obmen/shared";
import { router } from "expo-router";
import { ScrollView } from "react-native";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { s } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

const FLAGS = { uz: "🇺🇿", oz: "🇺🇿", ru: "🇷🇺", en: "🇬🇧", zh: "🇨🇳" } as const;

/** Тил танлаш ойнаси. Танланган тил телефонда сақланади ва серверга ҳам ёзилади. */
export default function LanguageScreen() {
  const { lang, setLang } = useI18n();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      {LANGS.map((l) => (
        <Pressable
          key={l}
          accessibilityRole="button"
          accessibilityState={{ selected: l === lang }}
          onPress={() => {
            setLang(l);
            if (router.canGoBack()) router.back();
          }}
          style={[s.card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }, l === lang && { borderColor: colors.brand, borderWidth: 2 }]}
        >
          <Text style={{ fontSize: 26 }}>{FLAGS[l]}</Text>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: colors.text }}>{LANG_NAMES[l]}</Text>
          {l === lang && <Text style={{ color: colors.brand, fontSize: 18 }}>✓</Text>}
        </Pressable>
      ))}
    </ScrollView>
  );
}
