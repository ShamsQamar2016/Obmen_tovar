import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../lib/auth";
import { colors } from "../lib/theme";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: colors.brand,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.bg },
          headerBackTitle: "Орқага",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: "Кириш", presentation: "modal" }} />
        <Stack.Screen name="items/[id]" options={{ title: "Буюм" }} />
        <Stack.Screen name="items/edit/[id]" options={{ title: "Таҳрирлаш" }} />
        <Stack.Screen name="offers/[id]" options={{ title: "Таклиф" }} />
        <Stack.Screen name="users/[id]" options={{ title: "Профил" }} />
      </Stack>
    </AuthProvider>
  );
}
