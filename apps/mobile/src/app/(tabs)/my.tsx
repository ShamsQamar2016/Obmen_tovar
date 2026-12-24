import type { Item, TKey } from "@obmen/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "../../components/Text";
import { Pressable } from "../../components/Pressable";
import { ItemCard } from "../../components/ItemCard";
import { RequireAuth } from "../../components/RequireAuth";
import { Button, Empty, ErrorView, Loading } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

const TABS = ["all", "ACTIVE", "RESERVED", "HIDDEN"] as const;
type Tab = (typeof TABS)[number];

/**
 * Яширин буюм: кулранг ва хира. Босилса «Яна алмашувга қўйилсинми?» деб сўралади;
 * «Ҳа»дан кейин оддий карточкага айланади ва кейинги босишда буюм ичига киради.
 */
function HiddenItem({ item, onActivated }: { item: Item; onActivated: (i: Item) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const ask = () =>
    Alert.alert(t("my.activateAsk"), item.title, [
      { text: t("my.activateNo"), style: "cancel" },
      {
        text: t("my.activateYes"),
        onPress: async () => {
          setBusy(true);
          try {
            onActivated(await api.updateItem(item.id, { status: "ACTIVE" }));
          } catch (e) {
            Alert.alert(e instanceof Error ? e.message : t("common.error"));
            setBusy(false);
          }
        },
      },
    ]);
  return (
    <View style={{ flex: 1 }}>
      <View pointerEvents="none" style={{ flex: 1, opacity: busy ? 0.35 : 0.55, filter: [{ grayscale: 1 }] }}>
        <ItemCard item={item} showStatus />
      </View>
      <Pressable
        onPress={ask}
        disabled={busy}
        accessibilityLabel={t("my.activateAsk")}
        style={({ pressed }) => ({ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16, backgroundColor: pressed ? "rgba(0,0,0,0.05)" : "transparent" })}
      >
        {/* Ёзув расмнинг қоқ ўртасида. */}
        <View style={{ width: "100%", aspectRatio: 1, alignItems: "center", justifyContent: "center", padding: 6 }}>
          <View style={{ backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, elevation: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text, textAlign: "center" }}>{t("my.hiddenTap")}</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

/** Карточка тагидаги ўчириш тугмаси: «Ўчирасизми?» деб сўраб, кейин ўчиради. */
function DeleteButton({ item, onDeleted }: { item: Item; onDeleted: (id: string) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const ask = () =>
    Alert.alert(t("owner.deleteConfirm"), item.title, [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("owner.delete"),
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await api.deleteItem(item.id);
            onDeleted(item.id);
          } catch (e) {
            Alert.alert(e instanceof Error ? e.message : t("common.error"));
            setBusy(false);
          }
        },
      },
    ]);
  return (
    <Pressable
      onPress={ask}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={`${t("owner.delete")}: ${item.title}`}
      style={({ pressed }) => ({
        marginTop: 6,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 9,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.redLine,
        backgroundColor: pressed ? colors.clipSoft : "#fff",
        opacity: busy ? 0.5 : 1,
      })}
    >
      <Text style={{ color: colors.red, fontWeight: "700", fontSize: 14 }}>{t("owner.delete")}</Text>
    </Pressable>
  );
}

function MyItems() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { data, setData, error, loading, refreshing, reload } = useFocusLoad(() => api.myItems(), [user?.id]);
  const [tab, setTab] = useState<Tab>("all");
  // Шу ерда фаоллаштирилган буюмлар «Яширин» бўлимида ҳам жойида қолади (ранги очилган ҳолда).
  const [revived, setRevived] = useState<string[]>([]);
  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const all = data ?? [];
  const hidden = all.filter((i) => i.status === "HIDDEN").length;
  const items = all.filter((i) => tab === "all" || i.status === tab || (tab === "HIDDEN" && revived.includes(i.id)));
  const label = (id: Tab) => (id === "all" ? t("my.tabAll") : t(`itemStatus.${id}` as TKey));

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={{ padding: 12, gap: 18 }}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          {hidden > 0 && (
            <View style={{ backgroundColor: colors.amberSoft, borderRadius: 18, padding: 14 }}>
              <Text style={{ color: colors.amber }}>{t("my.hiddenNote", { n: hidden })}</Text>
            </View>
          )}
          {all.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
              {TABS.map((id) => {
                const on = tab === id;
                const n = all.filter((i) => id === "all" || i.status === id).length;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setTab(id)}
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => ({
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: on ? colors.ink : colors.border,
                      backgroundColor: on ? colors.ink : "#fff",
                      transform: [{ scale: pressed ? 0.95 : 1 }],
                    })}
                  >
                    <Text style={{ fontWeight: "700", fontSize: 14, color: on ? "#fff" : colors.text }}>
                      {label(id)} ({n})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <View style={{ flex: 1, maxWidth: "50%" }}>
          {item.status === "HIDDEN" ? (
            <HiddenItem
              item={item}
              onActivated={(u) => {
                setRevived((r) => [...r, u.id]);
                setData((d) => (d ?? []).map((x) => (x.id === u.id ? u : x)));
              }}
            />
          ) : (
            <ItemCard item={item} showStatus />
          )}
          {item.status !== "RESERVED" && (
            <DeleteButton item={item} onDeleted={(id) => setData((d) => (d ?? []).filter((x) => x.id !== id))} />
          )}
        </View>
      )}
      ListEmptyComponent={
        <Empty title={t("my.emptyTitle")} text={t("my.emptyText")}>
          <Button title={`＋ ${t("nav.addItem")}`} onPress={() => router.push("/new")} />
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
