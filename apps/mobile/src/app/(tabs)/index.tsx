import { CURRENCIES, ITEM_SORTS, REGIONS, type Currency, type Item, type ItemSort, type TKey } from "@obmen/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { router, useIsFocused } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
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
import { tap } from "../../lib/haptics";
import { useTelegramChannel } from "../../lib/channel";
import { useI18n } from "../../lib/i18n";
import { plain } from "../../lib/plain";
import { colors } from "../../lib/theme";

const REGIONS_KEY = "obmen_regions";
const DISTRICTS_KEY = "obmen_districts";

export default function FeedScreen() {
  const { t, lang } = useI18n();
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
  // Тоифа ва «Текин» бирга ишлайди: масалан, фақат текин китоблар.
  const pickAll = () => {
    setFree(false);
    setCategory("");
  };
  const pickFree = () => {
    setFree((on) => !on);
    setKind("");
  };
  const pickKind = (k: "" | "swap" | "sale" | "rent" | "free") => {
    if (k === "free") {
      setKind("");
      setFree(true);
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
  /** `more`: рўйхатнинг давоми юкланмади (акс ҳолда бошидан юклаш хато берди). */
  const [error, setError] = useState<{ text: string; more: boolean } | null>(null);

  /** Энг сўнгги сўров рақами: секин интернетда кечикиб келган эски жавоб янги рўйхат устига чиқмасин. */
  const turn = useRef(0);
  const moreBusy = useRef(false);

  const load = useCallback(
    async (reset: boolean, from: string | null = null, keep = false) => {
      if (reset) {
        turn.current++;
        moreBusy.current = false;
      } else if (moreBusy.current) return;
      else moreBusy.current = true;
      const mine = turn.current;
      setError(null);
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
        if (mine !== turn.current) return;
        setItems((prev) => (reset ? page.items : [...prev, ...page.items.filter((i) => !prev.some((x) => x.id === i.id))]));
        setCursor(page.nextCursor);
      } catch (e) {
        if (mine !== turn.current) return;
        // Янги танлов юкланмади: эски рўйхат янгисиники бўлиб кўриниб қолмасин.
        if (reset && !keep) {
          setItems([]);
          setCursor(null);
        }
        setError({ text: e instanceof Error ? e.message : String(e), more: !reset });
      } finally {
        if (mine === turn.current) {
          moreBusy.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    // lang: тил алмашса, номлар янги тилда қайта олинади.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, category, citiesKey, districtsKey, free, kind, priced, priceKey, sort, currency, lang],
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
  // Баннер экрандан чиқиб кетса ёки бошқа бўлим очилса, айланиш тўхтайди.
  const [heroSeen, setHeroSeen] = useState(true);
  const focused = useIsFocused();

  const failed = error ? (
    <ErrorView
      message={error.text}
      onRetry={() => {
        if (error.more) return void load(false, cursor);
        setLoading(true);
        void load(true);
      }}
    />
  ) : null;

  const header = (
    <View style={{ marginBottom: -6 }}>
      <View style={{ marginHorizontal: -12, marginTop: -12 }} onLayout={(e) => (heroH.current = e.nativeEvent.layout.height)}>
        <Hero active={heroSeen && focused} onGift={openGifts} />
      </View>
      {/* Қидирув панели баннернинг пастки четига чиқиб туради. */}
      <View style={feedStyle.panel}>
        <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => {
            setQuery(v.trim());
            if (v.trim()) toPanel();
          }} onPickCategory={setCategory} />
        <RegionPicker value={cities} onChange={pickCities} districts={districts} wide />
        <KindTabs value={free ? "free" : kind} onChange={(k) => {
            pickKind(k);
            toPanel();
          }} />
      </View>
      <View style={{ height: 16 }} />
      <CategoryTiles value={category} onChange={setCategory} onAll={pickAll} free={free} onFree={pickFree} />
      {channel && (
        <Pressable
          onPress={() => router.push("/news")}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, backgroundColor: pressed ? colors.pad : "#fff", borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 })}
        >
          <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}>{t("news.title")}</Text>
          <Chevron />
        </Pressable>
      )}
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
              style={{ backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 10 }}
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
          <Display size={27}>{plain(t(kind === "rent" ? "rent.section" : "sale.section"))}</Display>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{t(kind === "rent" ? "rent.sectionHint" : "sale.sectionHint")}</Text>
        </View>
      )}
      {free && (
        <View style={{ marginBottom: 8 }}>
          <Display size={27}>{plain(t("free.section"))}</Display>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{t("free.sectionHint")}</Text>
        </View>
      )}
      {!free && !priced && <Display size={27} style={{ marginTop: 4 }}>{plain(t("home.latest"))}</Display>}
      {!loading && (query || category || free || kind || cities.length > 0) ? <AlertButton q={query} category={category} cities={cities} free={free} kind={free ? "" : kind} /> : null}
      {items.length && error && !error.more ? failed : null}
    </View>
  );

  return (
    <FlatList
      ref={list}
      data={items}
      extraData={loading}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={{ padding: 12, gap: 20 }}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        const seen = e.nativeEvent.contentOffset.y < heroH.current * 0.7;
        if (seen !== heroSeen) setHeroSeen(seen);
      }}
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%", opacity: loading ? 0.45 : 1 }}>
          <ItemCard item={item} />
        </View>
      )}
      ListEmptyComponent={failed ?? (loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 40 }} /> : <Empty title={t("home.nothingFound")} text={free ? t("free.empty") : priced && !query && !category && !priceKey ? t(kind === "rent" ? "rent.empty" : "sale.empty") : `${t("home.tryFilters")} ${t("home.beFirst")}`} />)}
      ListFooterComponent={error?.more && failed ? failed : undefined}
      onEndReachedThreshold={0.4}
      onEndReached={() => cursor && !loading && load(false, cursor)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            tap();
            setRefreshing(true);
            void load(true, null, true);
          }}
          tintColor={colors.brand}
        />
      }
    />
  );
}

/** Эълон тури бўйича бўлимлар: барчаси, алмашув, сотув, ижара, текин. */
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
    <View accessibilityRole="tablist" style={{ flexDirection: "row" }}>
      {tabs.map((tab) => {
        const on = value === tab.id;
        return (
          <Pressable
            key={tab.id || "all"}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 0, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, paddingHorizontal: 5, backgroundColor: on ? colors.pad : "transparent" }}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: on ? colors.ink : colors.gray, fontWeight: on ? "600" : "500", fontSize: 14, letterSpacing: -0.2 }}>{plain(tab.label)}</Text>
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
      style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: on ? colors.ink : colors.border, backgroundColor: on ? colors.ink : "#fff" }}
    >
      <Text style={{ color: on ? "#fff" : colors.text, fontWeight: on ? "700" : "500", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const feedStyle = StyleSheet.create({
  input: { flex: 1, borderWidth: 1, borderColor: colors.borderDeep, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  panel: { marginTop: -18, padding: 8, borderRadius: 26, backgroundColor: "#fff", boxShadow: "0 18px 36px -22px rgba(20, 60, 90, 0.55)" },
});
