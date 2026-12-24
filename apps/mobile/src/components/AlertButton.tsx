import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

/** «🔔 Янгиси чиқса хабар бер»: жорий қидирувни сақлайди — мос янги эълон чиқса, Telegram'да хабар келади. */
export function AlertButton({ q, category, cities, free, kind = "" }: { q: string; category: string; cities: string[]; free: boolean; kind?: "" | "swap" | "sale" | "rent" }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const key = `${q}|${category}|${cities.join()}|${free}|${kind}`;
  const [savedKey, setSavedKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!user) return router.push("/login");
    setBusy(true);
    setError(null);
    try {
      await api.saveSearch({ q, category: category || null, cities, free, kind: kind || null });
      setSavedKey(key);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  const box = { backgroundColor: colors.amberSoft, borderRadius: 18, padding: 14, marginTop: 4, marginBottom: 6, gap: 8 } as const;
  if (savedKey === key) {
    return (
      <View style={box}>
        <Text style={{ color: colors.amber, lineHeight: 20 }}>{t("alerts.saved")}</Text>
        {user && !user.telegramLinked && <Text style={{ color: colors.amber, fontWeight: "700" }}>{t("alerts.needTelegram")}</Text>}
        <Pressable onPress={() => router.push("/searches")}>
          <Text style={{ color: colors.amber, fontWeight: "700", textDecorationLine: "underline" }}>{t("alerts.myLink")}</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={{ marginTop: 4, marginBottom: 6, gap: 8 }}>
      <Pressable
        onPress={save}
        disabled={busy}
        style={({ pressed }) => ({ backgroundColor: "#fff", borderRadius: 999, borderWidth: 1, borderColor: colors.borderDeep, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", opacity: busy ? 0.6 : pressed ? 0.8 : 1 })}
      >
        <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}>{t("alerts.button")}</Text>
      </Pressable>
      {error && <Text style={{ color: colors.red }}>{error}</Text>}
    </View>
  );
}
