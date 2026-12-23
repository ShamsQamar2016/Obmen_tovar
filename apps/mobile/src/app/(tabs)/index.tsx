import { CURRENCIES, ITEM_SORTS, REGIONS, type Currency, type Item, type ItemSort, type TKey } from "@obmen/shared";
import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { Pressable } from "../../components/Pressable";
import { AlertButton } from "../../components/AlertButton";
import { CategoryTiles } from "../../components/CategoryTiles";
import { RegionPicker } from "../../components/RegionPicker";
import { SearchSuggest } from "../../components/SearchSuggest";
import { ItemCard } from "../../components/ItemCard";
import { Empty, ErrorView } from "../../components/ui";
import { api, kv } from "../../lib/api";
import { useTelegramChannel } from "../../lib/channel";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

const REGIONS_KEY = "obmen_regions";
const DISTRICTS_KEY = "obmen_districts";

export default function FeedScreen() {
  const { t } = useI18n();
  const channel = useTelegramChannel();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  /** «🎁 Текинга» плиткаси: фақат текин буюмлар. */
  const [free, setFree] = useState(false);
  /** Эълон тури бўлимлари: алмашув, сотув, ижара (текин — free орқали). */
  const [kind, setKind] = useState<"" | "swap" | "sale" | "rent">("");
  const priced = kind === "sale" || kind === "rent";
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [priceKey, setPriceKey] = useState("");
  const [currency, setCurrency] = useState<Currency>("UZS");
  const [sort, setSort] = useState<ItemSort>("new");
  const pickCategory = (c: string) => {
    setFree(false);
    setCategory(c);
  };
  const pickFree = () => {
    setFree((on) => !on);
    setKind("");
    setCategory("");
  };
  const pickKind = (k: "" | "swap" | "sale" | "rent" | "free") => {
    if (k === "free") {
      setKind("");
      setFree(true);
      setCategory("");
      return;
    }
    setFree(false);
    setKind(k);
    if (k !== "sale" && k !== "rent") {
      setPriceKey("");
      setSort("new");
    }
  };
  const [cities, setCities] = useState<string[]>([]);
  const citiesKey = cities.join(",");
  /** Танланган ҳудудлар ичидаги туманлар (бўш бўлса — бутун ҳудуд). */
  const [districts, setDistricts] = useState<string[]>([]);
  const districtsKey = districts.join(",");
  const [items, setItems] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (reset: boolean, from: string | null = null) => {
      try {
        const [pMin, pMax] = priceKey ? priceKey.split("-") : ["", ""];
        const page = await api.items({
          q: query,
          category,
          free: free ? "1" : undefined,
          kind: !free && kind ? kind : undefined,
          priceMin: priced && pMin ? pMin : undefined,
          priceMax: priced && pMax ? pMax : undefined,
          currency: priced && (pMin || pMax || sort !== "new") ? currency : undefined,
          sort: priced && sort !== "new" ? sort : undefined,
          city: citiesKey || undefined,
          district: districtsKey || undefined,
          cursor: reset ? undefined : (from ?? undefined),
        });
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
    [query, category, citiesKey, districtsKey, free, kind, priced, priceKey, sort, currency],
  );

  // Танланган ҳудудлар эслаб қолинади.
  useEffect(() => {
    void kv.get(REGIONS_KEY).then((v) => {
      const saved = (v ?? "").split(",").filter((r) => (REGIONS as readonly string[]).includes(r));
      if (saved.length) setCities(saved);
    });
    void kv.get(DISTRICTS_KEY).then((v) => setDistricts((v ?? "").split(",").filter(Boolean)));
  }, []);
  const pickCities = (next: string[], ds: string[]) => {
    setCities(next);
    setDistricts(ds);
    void kv.set(DISTRICTS_KEY, ds.join(","));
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
        <Text style={{ color: "#facc15", fontSize: 16, fontWeight: "700", marginTop: 2 }}>{t("home.heroGift")}</Text>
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
      <RegionPicker value={cities} onChange={pickCities} districts={districts} />
      <KindTabs value={free ? "free" : kind} onChange={pickKind} />
      <CategoryTiles value={category} onChange={pickCategory} free={free} onFree={pickFree} />
      {priced && !free && (
        <View style={{ backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 10, marginBottom: 10, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TextInput
              value={priceMin}
              onChangeText={setPriceMin}
              keyboardType="number-pad"
              placeholder={`${t("filter.price")}, ${t("filter.priceFrom")}`}
              placeholderTextColor="#a8a29e"
              style={feedStyle.input}
            />
            <TextInput
              value={priceMax}
              onChangeText={setPriceMax}
              keyboardType="number-pad"
              placeholder={t("filter.priceTo")}
              placeholderTextColor="#a8a29e"
              style={feedStyle.input}
            />
            <Pressable
              onPress={() => {
                const c = (s: string) => s.replace(/\D/g, "");
                setPriceKey(c(priceMin) || c(priceMax) ? `${c(priceMin)}-${c(priceMax)}` : "");
              }}
              style={{ backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>OK</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {CURRENCIES.map((c) => (
              <Chip key={c} on={currency === c} label={c === "USD" ? "$" : t("form.currencyUZS")} onPress={() => setCurrency(c)} />
            ))}
            {ITEM_SORTS.map((x) => (
              <Chip key={x} on={sort === x} label={t(`sort.${x}` as TKey)} onPress={() => setSort(x)} />
            ))}
          </ScrollView>
        </View>
      )}
      {priced && !free && (
        <View style={{ marginBottom: 4 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>{t(kind === "rent" ? "rent.section" : "sale.section")}</Text>
          <Text style={{ color: "#78716c", marginTop: 2 }}>{t(kind === "rent" ? "rent.sectionHint" : "sale.sectionHint")}</Text>
        </View>
      )}
      {free && (
        <View style={{ marginBottom: 4 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>{t("free.section")}</Text>
          <Text style={{ color: "#78716c", marginTop: 2 }}>{t("free.sectionHint")}</Text>
        </View>
      )}
      {!loading && (query || category || free || kind || cities.length > 0) ? <AlertButton q={query} category={category} cities={cities} free={free} kind={free ? "" : kind} /> : null}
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
      ListEmptyComponent={loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 40 }} /> : <Empty title={t("home.nothingFound")} text={free ? t("free.empty") : priced && !query && !category && !priceKey ? t(kind === "rent" ? "rent.empty" : "sale.empty") : `${t("home.tryFilters")} ${t("home.beFirst")}`} />}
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

/** Эълон тури бўйича бўлимлар (OLX'даги каби): барчаси, алмашув, сотув, ижара, текин. */
function KindTabs({ value, onChange }: { value: string; onChange: (k: "" | "swap" | "sale" | "rent" | "free") => void }) {
  const { t } = useI18n();
  const tabs = [
    { id: "", label: t("kind.all") },
    { id: "swap", label: t("tab.swap") },
    { id: "sale", label: t("tab.sale") },
    { id: "rent", label: t("tab.rent") },
    { id: "free", label: t("tab.free") },
  ] as const;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }} style={{ marginBottom: 8 }}>
      {tabs.map((tab) => (
        <Chip key={tab.id || "all"} on={value === tab.id} label={tab.label} onPress={() => onChange(tab.id)} dark />
      ))}
    </ScrollView>
  );
}

function Chip({ on, label, onPress, dark }: { on: boolean; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        borderRadius: 999,
        paddingHorizontal: dark ? 14 : 11,
        paddingVertical: dark ? 8 : 6,
        borderWidth: 1,
        borderColor: on ? (dark ? "#1c1917" : colors.brand) : colors.border,
        backgroundColor: on ? (dark ? "#1c1917" : colors.brand) : "#fff",
      }}
    >
      <Text style={{ color: on ? "#fff" : colors.text, fontWeight: dark ? "700" : "500", fontSize: dark ? 14 : 13 }}>{label}</Text>
    </Pressable>
  );
}

const feedStyle = {
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: colors.text, backgroundColor: "#fafaf9" },
} as const;
