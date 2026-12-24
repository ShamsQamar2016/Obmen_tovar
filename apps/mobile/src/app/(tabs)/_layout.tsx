import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { Text } from "../../components/Text";
import { Pressable } from "../../components/Pressable";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { HeartIcon, useFavorites } from "../../lib/favorites";
import { useI18n } from "../../lib/i18n";
import { FONTS, colors } from "../../lib/theme";
import { BrandTitle } from "../../components/BrandTitle";
import { TabBar } from "../../components/TabBar";

/** Сарлавҳадаги тил тугмаси: UZ */
function LangButton() {
  const { lang, t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/language")}
      accessibilityRole="button"
      accessibilityLabel={t("common.language")}
      hitSlop={8}
      style={{ marginRight: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.35)" }}
    >
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>{lang.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Сарлавҳадаги юракча: сараланганлар экрани (сони билан). */
function FavButton() {
  const { t } = useI18n();
  const { ids } = useFavorites();
  return (
    <Pressable
      onPress={() => router.push("/favorites")}
      accessibilityRole="button"
      accessibilityLabel={t("fav.title")}
      hitSlop={8}
      style={{ marginRight: 12, padding: 4 }}
    >
      <HeartIcon filled={false} size={25} />
      {ids.size > 0 && (
        <View style={{ position: "absolute", top: -4, right: -8, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.clip, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: colors.skyTop }}>
          <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{ids.size > 99 ? "99+" : ids.size}</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function TabsLayout() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [badge, setBadge] = useState(0);

  useEffect(() => {
    if (!user) return setBadge(0);
    const load = () => api.summary().then((x) => setBadge(x.incomingPending + x.activeTrades)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && load());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user]);

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        headerStyle: { backgroundColor: colors.skyTop },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: FONTS[600], fontSize: 20, color: colors.text },
        sceneStyle: { backgroundColor: colors.bg },
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <FavButton />
            <LangButton />
          </View>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Almashaman", headerTitle: () => <BrandTitle />, tabBarLabel: t("nav.home") }} />
      <Tabs.Screen name="my" options={{ title: t("nav.myItems") }} />
      <Tabs.Screen name="new" options={{ title: t("nav.newItem"), tabBarLabel: t("nav.add") }} />
      <Tabs.Screen
        name="offers"
        options={{ title: t("nav.offers"), tabBarBadge: badge > 0 ? badge : undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile") }} />
    </Tabs>
  );
}
