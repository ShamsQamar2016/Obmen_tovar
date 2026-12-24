import { router } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";
import { Text } from "../components/Text";
import { ItemCard } from "../components/ItemCard";
import { Display } from "../components/Display";
import { Button, Empty, ErrorView, Loading } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { HeartIcon, useFavorites } from "../lib/favorites";
import { useFocusLoad } from "../lib/hooks";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

function FavList() {
  const { user } = useAuth();
  const { ids, ready } = useFavorites();
  const { t } = useI18n();
  const { data, error, loading, refreshing, reload } = useFocusLoad(() => api.favorites(), [user?.id]);
  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  // Шу экранда юракча олиб ташланса, эълон рўйхатдан дарров йўқолади.
  const items = (data ?? []).filter((i) => !ready || ids.has(i.id));
  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={{ padding: 12, gap: 10 }}
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%" }}>
          <ItemCard item={item} />
        </View>
      )}
      ListEmptyComponent={
        <Empty title={t("fav.emptyTitle")} text={t("fav.emptyText")}>
          <Button title={t("nav.home")} onPress={() => router.navigate("/")} />
        </Empty>
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand} />}
    />
  );
}

export default function FavoritesScreen() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (loading) return <Loading />;
  if (user) return <FavList />;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.clipSoft, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
        <HeartIcon filled size={48} />
      </View>
      <Display size={24} style={{ textAlign: "center" }}>{t("fav.promptTitle")}</Display>
      <Text style={{ fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 8, lineHeight: 21 }}>{t("fav.promptText")}</Text>
      <Button title={t("fav.promptLogin")} onPress={() => router.push("/login")} style={{ alignSelf: "stretch", marginTop: 22 }} />
    </View>
  );
}
