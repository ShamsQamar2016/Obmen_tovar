import { Tabs } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { AppState, Text } from "react-native";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

const icon = (emoji: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
);

export default function TabsLayout() {
  const { user } = useAuth();
  const [badge, setBadge] = useState(0);

  useEffect(() => {
    if (!user) return setBadge(0);
    const load = () => api.summary().then((x) => setBadge(x.incomingPending + x.activeTrades)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && load());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [user]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        headerTitleStyle: { fontWeight: "700" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Obmen Tovar", tabBarLabel: "Бош саҳифа", tabBarIcon: icon("🏠") }} />
      <Tabs.Screen name="my" options={{ title: "Буюмларим", tabBarIcon: icon("📦") }} />
      <Tabs.Screen name="new" options={{ title: "Янги буюм", tabBarLabel: "Қўшиш", tabBarIcon: icon("➕") }} />
      <Tabs.Screen
        name="offers"
        options={{ title: "Таклифлар", tabBarIcon: icon("🔄"), tabBarBadge: badge > 0 ? badge : undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: "Профил", tabBarIcon: icon("👤") }} />
    </Tabs>
  );
}
