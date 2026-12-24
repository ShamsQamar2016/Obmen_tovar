import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { Text } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AgeGate } from "../components/AgeGate";
import { useApkUpdatePrompt } from "../lib/app-version";
import { AuthProvider } from "../lib/auth";
import { FavoritesProvider } from "../lib/favorites";
import { tap } from "../lib/haptics";
import { I18nProvider, useI18n } from "../lib/i18n";
import { FONTS, colors } from "../lib/theme";
import { useAutoUpdate } from "../lib/updates";

/**
 * Ҳавола (Telegram, App Links) иловани бирор ички саҳифада очса ҳам, унинг остида
 * бош саҳифа (пастки менюли экран) турсин: орқага қайтиш стрелкаси ва тугмаси ишлайди.
 */
export const unstable_settings = { anchor: "(tabs)" };

/** Янгиланиш юклангач, қайта юкланиш олдидан кўринадиган ёзув. */
function UpdatingBanner() {
  const applying = useAutoUpdate();
  useApkUpdatePrompt();
  const { t } = useI18n();
  if (!applying) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 48, left: 16, right: 16, alignItems: "center" }}>
      <Text style={{ backgroundColor: colors.ink, color: "#fff", fontWeight: "600", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, overflow: "hidden" }}>
        {t("app.updating")}
      </Text>
    </View>
  );
}

/** Саҳифа алмашганда енгил титраш: тепадаги ва телефоннинг ўз «орқага» тугмаси ҳам сезилсин. */
function useNavigationTap() {
  const path = usePathname();
  const last = useRef(path);
  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    tap();
  }, [path]);
}

function AppStack() {
  const { t } = useI18n();
  useNavigationTap();
  // Android экранни тўлиқ эгаллайди (edge-to-edge): ички саҳифаларнинг пастки қисми (масалан «Сақлаш»)
  // телефоннинг пастки тугмалари остида қолмасин. Пастки менюли экранлар буни менюнинг ўзида ҳисоблайди.
  const insets = useSafeAreaInsets();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.skyTop },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: FONTS[600], fontSize: 19, color: colors.text },
        contentStyle: { backgroundColor: colors.bg, paddingBottom: insets.bottom },
        headerBackTitle: t("common.back"),
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <Stack.Screen name="login" options={{ title: t("nav.login"), presentation: "modal" }} />
      <Stack.Screen name="language" options={{ title: t("common.language"), presentation: "modal" }} />
      <Stack.Screen name="items/[id]" options={{ title: t("nav.item") }} />
      <Stack.Screen name="items/edit/[id]" options={{ title: t("nav.edit") }} />
      <Stack.Screen name="items/swap/[id]" options={{ title: t("owner.swap") }} />
      <Stack.Screen name="offers/[id]" options={{ title: t("nav.offer") }} />
      <Stack.Screen name="users/[id]" options={{ title: t("nav.profile") }} />
      <Stack.Screen name="favorites" options={{ title: t("fav.title") }} />
      <Stack.Screen name="searches" options={{ title: t("alerts.title") }} />
      <Stack.Screen name="contact" options={{ title: t("contact.title") }} />
      <Stack.Screen name="news" options={{ title: t("news.title") }} />
    </Stack>
  );
}

export default function RootLayout() {
  // Шрифт илованинг ўз файлидан очилади; очилмаса, илова тизим шрифти билан ишлайверади.
  const [fontReady, fontError] = useFonts({
    [FONTS[400]]: require("../../assets/fonts/Onest-400.ttf"),
    [FONTS[500]]: require("../../assets/fonts/Onest-500.ttf"),
    [FONTS[600]]: require("../../assets/fonts/Onest-600.ttf"),
  });
  if (!fontReady && !fontError) return null;
  return (
    <I18nProvider>
      <AuthProvider>
        <FavoritesProvider>
          <StatusBar style="dark" />
          <AppStack />
          <AgeGate />
          <UpdatingBanner />
        </FavoritesProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
