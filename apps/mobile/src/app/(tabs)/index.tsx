import { CURRENCIES, ITEM_SORTS, REGIONS, type Currency, type Item, type ItemSort, type TKey } from "@obmen/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { router, useIsFocused } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Art } from "../../components/Art";
import { Display } from "../../components/Display";
import { Hero } from "../../components/Hero";
import { Chevron } from "../../components/Icons";
import { Pressable } from "../../components/Pressable";
import { AlertButton } from "../../components/AlertButton";
import { CategoryTiles } from "../../components/CategoryTiles";
import { RegionPicker } from "../../components/RegionPicker";
import { SearchSuggest } from "../../components/SearchSuggest";
import { ItemCard } from "../../components/ItemCard";
import { Empty, ErrorView, s } from "../../components/ui";
import { api, kv } from "../../lib/api";
import { useTelegramChannel } from "../../lib/channel";
import { useI18n } from "../../lib/i18n";
import { plain } from "../../lib/plain";
import { KIND_COLORS, colors } from "../../lib/theme";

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

  /** Бўлим танлангач рўйхат кўринсин: қидирув панелигача сурилади (баннер анча баланд). */
  const list = useRef<FlatList<Item>>(null);
  const heroH = useRef(500);
  const toPanel = useCallback(() => list.current?.scrollToOffset({ offset: Math.max(0, heroH.current - 44), animated: true }), []);

  /** «...ёки бир-бирингизга совға қилинг»: текин буюмлар бўлимини очади. */
  const openGifts = useCallback(() => {
    setKind("");
    setCategory("");
    setFree(true);
    toPanel();
  }, [toPanel]);
  // Баннер экрандан чиқиб кетса ёки бошқа бўлим очилса, 3D алмашув тўхтайди.
  const [heroSeen, setHeroSeen] = useState(true);
  const focused = useIsFocused();

  const header = (
    <View style={{ paddingBottom: 6 }}>
      <View style={{ marginHorizontal: -12, marginTop: -12 }} onLayout={(e) => (heroH.current = e.nativeEvent.layout.height)}>
        <Hero active={heroSeen && focused} onGift={openGifts} />
      </View>
      {/* Қидирув панели баннернинг пастки четига чиқиб туради. */}
      <View style={feedStyle.panel}>
        <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => {
            setQuery(v.trim());
            if (v.trim()) toPanel();
          }} onPickCategory={pickCategory} />
        <RegionPicker value={cities} onChange={pickCities} districts={districts} wide />
        <KindTabs value={free ? "free" : kind} onChange={(k) => {
            pickKind(k);
            toPanel();
          }} />
      </View>
      <Text style={{ paddingHorizontal: 4, marginTop: 10, marginBottom: 12, color: colors.muted, fontSize: 13, lineHeight: 18 }}>{plain(t("alerts.tip"))}</Text>
      {channel && (
        <Pressable
          onPress={() => router.push("/news")}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14, backgroundColor: pressed ? "#166ba6" : colors.telegram, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 })}
        >
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{t("news.title")}</Text>
          <Chevron color="#fff" />
        </Pressable>
      )}
      <CategoryTiles value={category} onChange={pickCategory} free={free} onFree={pickFree} />
      {priced && !free && (
        <View style={[s.card, { padding: 10, marginBottom: 14, gap: 8 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TextInput
              value={priceMin}
              onChangeText={setPriceMin}
              keyboardType="number-pad"
              placeholder={`${t("filter.price")}, ${t("filter.priceFrom")}`}
              placeholderTextColor={colors.faint}
              style={feedStyle.input}
            />
            <TextInput
              value={priceMax}
              onChangeText={setPriceMax}
              keyboardType="number-pad"
              placeholder={t("filter.priceTo")}
              placeholderTextColor={colors.faint}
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
        <View style={{ marginBottom: 8 }}>
          <Display size={34}>{plain(t(kind === "rent" ? "rent.section" : "sale.section"))}</Display>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{t(kind === "rent" ? "rent.sectionHint" : "sale.sectionHint")}</Text>
        </View>
      )}
      {free && (
        <View style={{ marginBottom: 8 }}>
          <Display size={34}>{plain(t("free.section"))}</Display>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{t("free.sectionHint")}</Text>
        </View>
      )}
      {!loading && (query || category || free || kind || cities.length > 0) ? <AlertButton q={query} category={category} cities={cities} free={free} kind={free ? "" : kind} /> : null}
    </View>
  );

  if (error && !items.length) return <ErrorView message={error} onRetry={() => load(true)} />;

  return (
    <FlatList
      ref={list}
      data={items}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={{ padding: 12, gap: 10 }}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        const seen = e.nativeEvent.contentOffset.y < heroH.current * 0.7;
        if (seen !== heroSeen) setHeroSeen(seen);
      }}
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

/** Эълон тури бўйича бўлимлар: барчаси, алмашув, сотув, ижара, текин. Ҳар бирининг ўз ранги ва 3D белгиси бор. */
function KindTabs({ value, onChange }: { value: string; onChange: (k: "" | "swap" | "sale" | "rent" | "free") => void }) {
  const { t } = useI18n();
  const tabs = [
    { id: "", art: "other", label: t("kind.all") },
    { id: "swap", art: "swap", label: t("tab.swap") },
    { id: "sale", art: "sale", label: t("tab.sale") },
    { id: "rent", art: "rent", label: t("tab.rent") },
    { id: "free", art: "free", label: t("tab.free") },
  ] as const;
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 2 }}>
      {tabs.map((tab) => {
        const on = value === tab.id;
        const c = tab.id ? KIND_COLORS[tab.id] : { bg: colors.ink, fg: "#fff" };
        return (
          <Pressable
            key={tab.id || "all"}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 0, alignItems: "center", gap: 3, borderRadius: 12, paddingTop: 6, paddingBottom: 7, paddingHorizontal: 2, backgroundColor: on ? c.bg : "transparent" }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: on ? "#fff" : "transparent" }}>
              <Art id={tab.art} size={37} />
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: on ? c.fg : colors.text, fontWeight: "700", fontSize: 12.5, letterSpacing: -0.2 }}>{plain(tab.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : "#fff" }}
    >
      <Text style={{ color: on ? "#fff" : colors.text, fontWeight: on ? "700" : "500", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const feedStyle = StyleSheet.create({
  input: { flex: 1, borderWidth: 1, borderColor: colors.borderDeep, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  panel: { marginTop: -30, marginHorizontal: -2, padding: 10, borderRadius: 18, backgroundColor: "#fff", boxShadow: "0 8px 22px -8px rgba(5, 60, 15, 0.35)" },
});
