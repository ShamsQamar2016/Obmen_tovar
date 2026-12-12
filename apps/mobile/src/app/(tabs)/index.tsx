import { REGIONS, districtOptions, type Item } from "@obmen/shared";
import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { AlertButton } from "../../components/AlertButton";
import { CategoryTiles } from "../../components/CategoryTiles";
import { RegionPicker } from "../../components/RegionPicker";
import { SearchSuggest } from "../../components/SearchSuggest";
import { ItemCard } from "../../components/ItemCard";
import { Chips, Empty, ErrorView } from "../../components/ui";
import { api, kv } from "../../lib/api";
import { useTelegramChannel } from "../../lib/channel";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

const REGIONS_KEY = "obmen_regions";

export default function FeedScreen() {
  const { t, lang } = useI18n();
  const channel = useTelegramChannel();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  /** «🎁 Текинга» плиткаси: фақат текин буюмлар. */
  const [free, setFree] = useState(false);
  const pickCategory = (c: string) => {
    setFree(false);
    setCategory(c);
  };
  const pickFree = () => {
    setFree((on) => !on);
    setCategory("");
  };
  const [cities, setCities] = useState<string[]>([]);
  const citiesKey = cities.join(",");
  /** Туман: фақат битта ҳудуд танланганда. */
  const [district, setDistrict] = useState("");
  const districts = districtOptions(cities.length === 1 ? cities[0] : "", lang);
  const [items, setItems] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (reset: boolean, from: string | null = null) => {
      try {
        const page = await api.items({ q: query, category, free: free ? "1" : undefined, city: citiesKey || undefined, district: (cities.length === 1 && district) || undefined, cursor: reset ? undefined : (from ?? undefined) });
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
    [query, category, citiesKey, district, free],
  );

  // Танланган ҳудудлар эслаб қолинади.
  useEffect(() => {
    void kv.get(REGIONS_KEY).then((v) => {
      const saved = (v ?? "").split(",").filter((r) => (REGIONS as readonly string[]).includes(r));
      if (saved.length) setCities(saved);
    });
  }, []);
  const pickCities = (next: string[]) => {
    setCities(next);
    setDistrict("");
    void kv.set(REGIONS_KEY, next.join(","));
  };

  useEffect(() => {
    setLoading(true);
    void load(true);
  }, [load]);

  const header = (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ backgroundColor: "#1e1b4b", borderRadius: 16, padding: 16, marginBottom: 12 }}>
        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }}>{t("home.heroShortTitle")}</Text>
        <Text style={{ color: "#fff", opacity: 0.9, marginTop: 4 }}>{t("home.heroShortText")}</Text>
        {channel && (
          <Pressable
            onPress={() => router.push("/news")}
            style={{ alignSelf: "flex-start", marginTop: 12, backgroundColor: "#0284c7", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>📢 {t("news.title")} ›</Text>
          </Pressable>
        )}
      </View>
      <Text style={{ backgroundColor: "#fffbeb", borderColor: "#fde68a", borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8, color: "#78350f", fontSize: 13, lineHeight: 18 }}>
        {t("alerts.tip")}
      </Text>
      <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => setQuery(v.trim())} onPickCategory={pickCategory} />
      <RegionPicker value={cities} onChange={pickCities} />
      {districts.length > 0 && (
        <Chips value={district} onChange={setDistrict} options={[{ value: "", label: t("home.allDistricts") }, ...districts.map((d) => ({ value: d.id, label: d.label }))]} />
      )}
      <CategoryTiles value={category} onChange={pickCategory} free={free} onFree={pickFree} />
      {free && (
        <View style={{ marginBottom: 4 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>{t("free.section")}</Text>
          <Text style={{ color: "#78716c", marginTop: 2 }}>{t("free.sectionHint")}</Text>
        </View>
      )}
      {!loading && (query || category || free || cities.length > 0) ? <AlertButton q={query} category={category} cities={cities} free={free} /> : null}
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
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%" }}>
          <ItemCard item={item} />
        </View>
      )}
      ListEmptyComponent={loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 40 }} /> : <Empty title={t("home.nothingFound")} text={free ? t("free.empty") : `${t("home.tryFilters")} ${t("home.beFirst")}`} />}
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
