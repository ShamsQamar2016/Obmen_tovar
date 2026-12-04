import { CATEGORIES, type Item } from "@obmen/shared";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, Text, TextInput, View } from "react-native";
import { ItemCard } from "../../components/ItemCard";
import { Chips, Empty, ErrorView, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

export default function FeedScreen() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (reset: boolean, from: string | null = null) => {
      try {
        const page = await api.items({ q: query, category, cursor: reset ? undefined : (from ?? undefined) });
        setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
        setCursor(page.nextCursor);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [query, category],
  );

  useEffect(() => {
    setLoading(true);
    void load(true);
  }, [load]);

  const header = (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ backgroundColor: colors.brand, borderRadius: 16, padding: 16, marginBottom: 12 }}>
        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }}>{t("home.heroShortTitle")}</Text>
        <Text style={{ color: "#fff", opacity: 0.9, marginTop: 4 }}>{t("home.heroShortText")}</Text>
      </View>
      <TextInput
        value={q}
        onChangeText={setQ}
        onSubmitEditing={() => setQuery(q.trim())}
        returnKeyType="search"
        placeholder={t("home.searchPlaceholder")}
        placeholderTextColor="#a8a29e"
        style={[s.input, { marginBottom: 12 }]}
      />
      <Chips value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.icon} ${t(`cat.${c.id}`)}` }))} />
    </View>
  );

  if (error && !items.length) return <ErrorView message={error} onRetry={() => load(true)} />;

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={{ padding: 12, gap: 10 }}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%" }}>
          <ItemCard item={item} />
        </View>
      )}
      ListEmptyComponent={loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 40 }} /> : <Empty title={t("home.nothingFound")} text={`${t("home.tryFilters")} ${t("home.beFirst")}`} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => cursor && !loading && load(false, cursor)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load(true);
          }}
          tintColor={colors.brand}
        />
      }
    />
  );
}
