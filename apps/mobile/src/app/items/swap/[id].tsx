import { REGIONS, isFreeOnlyCategory, itemText, regionLabel, type Item } from "@obmen/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Text, TextInput } from "../../../components/Text";
import { Pressable } from "../../../components/Pressable";
import { KeyboardSafe } from "../../../components/KeyboardSafe";
import { RegionPicker } from "../../../components/RegionPicker";
import { RequireAuth } from "../../../components/RequireAuth";
import { Button, ErrorView, ItemPhoto, Loading, s } from "../../../components/ui";
import { api, ApiError, kv, type ItemDetail } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { useI18n } from "../../../lib/i18n";
import { plain } from "../../../lib/plain";
import { colors } from "../../../lib/theme";

const REGIONS_KEY = "obmen_regions";
/** AI таклифлари ранги. */
const AI = colors.brandDark;

/** Эълон карточкаси: босилса танланади/бекор бўлади. reason — AI нима учун таклиф қилгани. */
function PickCard({ item, reason, on, onToggle }: { item: Item; reason?: string; on: boolean; onToggle: () => void }) {
  const { lang } = useI18n();
  return (
    <Pressable
      onPress={onToggle}
      onLongPress={() => router.push(`/items/${item.id}`)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={{
        width: "48.5%",
        backgroundColor: colors.card,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: on ? colors.brand : colors.border,
        overflow: "hidden",
        marginBottom: 10,
      }}
    >
      <View>
        <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 4 / 3 }} />
        <View
          style={{
            position: "absolute",
            right: 8,
            top: 8,
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: on ? colors.brand : "rgba(255,255,255,0.92)",
          }}
        >
          <Text style={{ color: on ? "#fff" : colors.muted, fontWeight: "800", fontSize: 16 }}>{on ? "✓" : "+"}</Text>
        </View>
      </View>
      <View style={{ padding: 8, gap: 2 }}>
        <Text numberOfLines={1} style={{ fontWeight: "700", color: colors.text }}>{itemText(item).title}</Text>
        <Text numberOfLines={1} style={[s.muted, { fontSize: 12 }]}>{regionLabel(item.city, lang)}</Text>
        {reason ? (
          <Text style={{ fontSize: 12, color: AI, backgroundColor: colors.brandSoft, borderRadius: 8, padding: 6, marginTop: 4 }}>{reason}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * «Алмаштириш»: AI мос эълонларни таклиф қилади, эгаси ўзи ҳам қидиради.
 * Таклифни фақат эгасининг ўзи «Таклиф юбориш» тугмаси билан юборади.
 */
function Swap() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { user } = useAuth();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cities, setCities] = useState<string[] | null>(null);
  const [ai, setAi] = useState<{ picks: { item: Item; reason: string }[]; ideas: string[] } | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "off" | "error">("idle");
  const [aiError, setAiError] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Map<string, Item>>(new Map());
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ sent: number; failed: string[] } | null>(null);

  useEffect(() => {
    api.item(id).then(setItem).catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
    void kv.get(REGIONS_KEY).then((v) => setCities((v ?? "").split(",").filter((r) => (REGIONS as readonly string[]).includes(r))));
  }, [id]);

  const usable = !!item && !!user && item.owner.id === user.id && (item.status === "ACTIVE" || item.status === "HIDDEN") && !isFreeOnlyCategory(item.category);
  const citiesKey = (cities ?? []).join(",");

  async function askAi() {
    setAiState("loading");
    try {
      setAi(await api.aiSwap(id, cities ?? []));
      setAiState("idle");
    } catch (e) {
      if (e instanceof ApiError && e.code === "ai_off") setAiState("off");
      else {
        setAiError(e instanceof Error ? e.message : String(e));
        setAiState("error");
      }
    }
  }

  async function search(reset: boolean) {
    setSearching(true);
    try {
      const page = await api.items({ q: query, kind: "swap", city: citiesKey || undefined, cursor: reset ? undefined : (cursor ?? undefined) });
      // Текин, сотувдаги ва ижарадаги буюмлар алмашувга эмас: уларга буюм таклиф қилинмайди.
      const others = page.items.filter((i) => i.owner.id !== user?.id && !i.free && (i.kind || "swap") === "swap");
      setFound((prev) => (reset ? others : [...prev, ...others]));
      setCursor(page.nextCursor);
    } catch {
      /* қидирув хатоси экранни бузмасин */
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (usable && cities) void askAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable, citiesKey, cities === null]);

  useEffect(() => {
    if (usable && cities) void search(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable, query, citiesKey, cities === null]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const toggle = (i: Item) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(i.id)) next.delete(i.id);
      else next.set(i.id, i);
      return next;
    });

  async function send() {
    if (!item) return;
    setSending(true);
    const sentIds = new Set<string>();
    const failed: string[] = [];
    for (const target of picked.values()) {
      try {
        await api.createOffer({ targetItemId: target.id, offeredItemId: item.id, cashTopUp: 0, message: message.trim() || null });
        sentIds.add(target.id);
      } catch (e) {
        failed.push(`${itemText(target).title}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setResult({ sent: sentIds.size, failed });
    setPicked(new Map());
    setSending(false);
    setAi((prev) => prev && { ...prev, picks: prev.picks.filter((p) => !sentIds.has(p.item.id)) });
    setFound((prev) => prev.filter((i) => !sentIds.has(i.id)));
  }

  if (loadError) return <ErrorView message={loadError} />;
  if (!item || !user || cities === null) return <Loading />;
  if (item.owner.id !== user.id) return <ErrorView message={t("editItem.notYours")} />;

  const aiIds = new Set((ai?.picks ?? []).map((p) => p.item.id));
  const grid = { flexDirection: "row" as const, flexWrap: "wrap" as const, justifyContent: "space-between" as const };

  return (
    <KeyboardSafe style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={[s.card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, marginBottom: 12 }]}>
          <ItemPhoto item={item} small style={{ width: 60, height: 60, borderRadius: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={s.h2}>{plain(t("swap.title"))}</Text>
            <Text numberOfLines={1} style={s.muted}>
              {t("swap.yourItem")}: <Text style={{ fontWeight: "700", color: colors.text }}>{item.title}</Text>
            </Text>
          </View>
        </View>

        {!usable ? (
          <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 12, borderRadius: 12 }}>{t("swap.unavailable")}</Text>
        ) : (
          <>
            {result && (
              <View style={{ backgroundColor: colors.brandSoft, borderRadius: 14, padding: 12, marginBottom: 12, gap: 4 }}>
                {result.sent > 0 && <Text style={{ fontWeight: "700", color: colors.brandDark }}>{t("swap.sent", { n: String(result.sent) })}</Text>}
                {result.failed.map((f) => (
                  <Text key={f} style={{ color: colors.red, fontSize: 13 }}>{f}</Text>
                ))}
                <Pressable onPress={() => router.push("/(tabs)/offers")}>
                  <Text style={{ color: colors.brandDark, fontWeight: "700", textDecorationLine: "underline" }}>{t("swap.toOffers")} →</Text>
                </Pressable>
              </View>
            )}
            <Text style={[s.muted, { marginBottom: 8 }]}>{t("swap.lead")}</Text>
            <RegionPicker
              value={cities}
              onChange={(next) => {
                setCities(next);
                void kv.set(REGIONS_KEY, next.join(","));
              }}
            />

            {aiState !== "off" && (
              <View style={{ backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 12, marginBottom: 18 }}>
                <Text style={[s.h2, { marginBottom: 10 }]}>{t("swap.aiTitle")}</Text>
                {aiState === "loading" ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 }}>
                    <ActivityIndicator color={AI} />
                    <Text style={{ color: AI, flex: 1 }}>{t("swap.aiLoading")}</Text>
                  </View>
                ) : aiState === "error" ? (
                  <View style={{ gap: 8 }}>
                    <Text style={{ color: colors.red }}>{aiError}</Text>
                    <Button title={t("common.retry")} variant="ghost" onPress={askAi} />
                  </View>
                ) : ai && ai.picks.length ? (
                  <View style={grid}>
                    {ai.picks.map((p) => (
                      <PickCard key={p.item.id} item={p.item} reason={p.reason} on={picked.has(p.item.id)} onToggle={() => toggle(p.item)} />
                    ))}
                  </View>
                ) : ai ? (
                  <Text style={s.muted}>{t("swap.aiNone")}</Text>
                ) : null}
                {ai && ai.ideas.length > 0 && (
                  <View style={{ marginTop: 6, gap: 6 }}>
                    <Text style={[s.muted, { fontSize: 13 }]}>{t("swap.ideas")}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {ai.ideas.map((idea) => (
                        <Pressable
                          key={idea}
                          onPress={() => setQ(idea)}
                          style={{ backgroundColor: "#fff", borderRadius: 999, borderWidth: 1, borderColor: colors.borderDeep, paddingHorizontal: 12, paddingVertical: 6 }}
                        >
                          <Text style={{ color: AI }}>{idea}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            <Text style={s.h2}>{t("swap.manualTitle")}</Text>
            <Text style={[s.muted, { marginBottom: 8 }]}>{t("swap.manualHint")}</Text>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={plain(t("home.searchPlaceholder"))}
              placeholderTextColor={colors.faint}
              returnKeyType="search"
              style={[s.input, { marginBottom: 12 }]}
            />
            <View style={grid}>
              {found
                .filter((i) => !aiIds.has(i.id))
                .map((i) => (
                  <PickCard key={i.id} item={i} on={picked.has(i.id)} onToggle={() => toggle(i)} />
                ))}
            </View>
            {searching && <ActivityIndicator color={colors.brand} style={{ marginVertical: 16 }} />}
            {!searching && !found.length && <Text style={[s.muted, { textAlign: "center", marginVertical: 16 }]}>{t("home.nothingFound")}</Text>}
            {!searching && cursor && <Button title={t("home.loadMore")} variant="ghost" onPress={() => search(false)} />}
          </>
        )}
      </ScrollView>

      {picked.size > 0 && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, padding: 10, gap: 8 }}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            maxLength={1000}
            placeholder={t("offerForm.messagePlaceholder")}
            placeholderTextColor={colors.faint}
            style={s.input}
          />
          <Button title={sending ? t("swap.sending") : t("swap.send", { n: String(picked.size) })} onPress={send} loading={sending} />
          <Text style={[s.muted, { fontSize: 11 }]}>{t("swap.note")}</Text>
        </View>
      )}
    </KeyboardSafe>
  );
}

export default function SwapScreen() {
  return (
    <RequireAuth>
      <Swap />
    </RequireAuth>
  );
}
