import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { AppState, Pressable, Text } from "react-native";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

const icon = (emoji: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
);

/** Сарлавҳадаги тил тугмаси: 🌐 UZ */
function LangButton() {
  const { lang, t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/language")}
      accessibilityRole="button"
      accessibilityLabel={t("common.language")}
      hitSlop={8}
      style={{ marginRight: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}
    >
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>🌐 {lang.toUpperCase()}</Text>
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
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        headerTitleStyle: { fontWeight: "700" },
        sceneStyle: { backgroundColor: colors.bg },
        headerRight: () => <LangButton />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Obmen Tovar", tabBarLabel: t("nav.home"), tabBarIcon: icon("🏠") }} />
      <Tabs.Screen name="my" options={{ title: t("nav.myItems"), tabBarIcon: icon("📦") }} />
      <Tabs.Screen name="new" options={{ title: t("nav.newItem"), tabBarLabel: t("nav.add"), tabBarIcon: icon("➕") }} />
      <Tabs.Screen
        name="offers"
        options={{ title: t("nav.offers"), tabBarIcon: icon("🔄"), tabBarBadge: badge > 0 ? badge : undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile"), tabBarIcon: icon("👤") }} />
    </Tabs>
  );
}
