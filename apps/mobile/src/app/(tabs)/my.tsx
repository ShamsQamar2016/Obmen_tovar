import { router } from "expo-router";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { ItemCard } from "../../components/ItemCard";
import { RequireAuth } from "../../components/RequireAuth";
import { Button, Empty, ErrorView, Loading } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { colors } from "../../lib/theme";

function MyItems() {
  const { user } = useAuth();
  const { data, error, loading, refreshing, reload } = useFocusLoad(() => api.myItems(), [user?.id]);
  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const hidden = (data ?? []).filter((i) => i.status === "HIDDEN").length;
  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={{ padding: 12, gap: 10 }}
      ListHeaderComponent={
        hidden > 0 ? (
          <View style={{ backgroundColor: colors.amberSoft, borderRadius: 12, padding: 12 }}>
            <Text style={{ color: colors.amber }}>
              {hidden} та яширин буюмингиз бор. Алмашувда олганларини қайта алмашувга қўйиб, занжирни давом эттиринг! 📎➡️🏠
            </Text>
          </View>
        ) : undefined
      }
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%" }}>
          <ItemCard item={item} showStatus />
        </View>
      )}
      ListEmptyComponent={
        <Empty title="Буюм йўқ" text="Кераксиз буюмингизни жойланг — балки кимгадир айнан шу керакдир.">
          <Button title="＋ Буюм қўшиш" onPress={() => router.push("/new")} />
        </Empty>
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand} />}
    />
  );
}

export default function MyScreen() {
  return (
    <RequireAuth>
      <MyItems />
    </RequireAuth>
  );
}
