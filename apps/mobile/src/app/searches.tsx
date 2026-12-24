import { searchLabel } from "@obmen/shared";
import { router } from "expo-router";
import { Alert, FlatList, View } from "react-native";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { BellIcon } from "../components/Icons";
import { Button, Empty, ErrorView, Loading, s } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useFocusLoad } from "../lib/hooks";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

/** «Хабар бериладиган қидирувлар»: рўйхат ва ўчириш. */
export default function SearchesScreen() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { data, error, loading, reload, setData } = useFocusLoad(() => (user ? api.searches() : Promise.resolve([])), [user?.id]);

  if (!user) {
    return (
      <View style={{ padding: 20, gap: 14 }}>
        <Text style={s.muted}>{t("alerts.hint")}</Text>
        <Button title={t("nav.login")} onPress={() => router.push("/login")} />
      </View>
    );
  }
  if (loading && !data) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const remove = (id: string) =>
    Alert.alert(t("alerts.title"), t("alerts.deleteConfirm"), [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("alerts.delete"),
        style: "destructive",
        onPress: () => void api.deleteSearch(id).then(() => setData((data ?? []).filter((x) => x.id !== id))),
      },
    ]);

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(x) => x.id}
      contentContainerStyle={{ padding: 14, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <Text style={s.muted}>{t("alerts.hint")}</Text>
          {!user.telegramLinked && (
            <Pressable onPress={() => router.push("/(tabs)/profile")} style={{ backgroundColor: colors.amberSoft, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: colors.amber, fontWeight: "700" }}>{t("alerts.needTelegram")}</Text>
            </Pressable>
          )}
        </View>
      }
      ListEmptyComponent={<Empty title={t("alerts.empty")} text="" />}
      renderItem={({ item }) => (
        <View style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 }]}>
          <BellIcon />
          <Text style={{ flex: 1, fontWeight: "600", color: colors.text }}>{searchLabel(item, lang)}</Text>
          <Pressable onPress={() => remove(item.id)} hitSlop={8}>
            <Text style={{ color: colors.red, fontWeight: "600" }}>{t("alerts.delete")}</Text>
          </Pressable>
        </View>
      )}
    />
  );
}
