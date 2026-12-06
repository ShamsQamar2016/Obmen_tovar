import { describeCash, groupOffers, offerShelf, timeAgo, type Offer, type OfferShelf, type TKey } from "@obmen/shared";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { RequireAuth } from "../../components/RequireAuth";
import { Empty, ErrorView, ItemPhoto, Loading, OfferBadge, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

function Row({ o, incoming }: { o: Offer; incoming: boolean }) {
  const { t, lang } = useI18n();
  const mine = incoming ? o.targetItem : o.offeredItem;
  const theirs = incoming ? o.offeredItem : o.targetItem;
  const other = incoming ? o.fromUser : o.toUser;
  const cash = describeCash(o.cashTopUp, o.fromUser.name, o.toUser.name, lang);
  return (
    <Pressable onPress={() => router.push(`/offers/${o.id}`)} style={[s.card, { flexDirection: "row", alignItems: "center", padding: 10, gap: 10 }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <ItemPhoto item={mine} style={{ width: 52, height: 52, borderRadius: 10 }} />
        <Text style={{ color: colors.brand, marginHorizontal: 2 }}>⇄</Text>
        <ItemPhoto item={theirs} style={{ width: 52, height: 52, borderRadius: 10 }} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontWeight: "600", color: colors.text }}>{mine.title} ⇄ {theirs.title}</Text>
        <Text numberOfLines={1} style={s.muted}>{incoming ? t("offers.from") : t("offers.to")}: {other.name} · {timeAgo(o.updatedAt, lang)}</Text>
        {cash && <Text numberOfLines={1} style={[s.muted, { fontSize: 12 }]}>💰 {cash}</Text>}
        <View style={{ marginTop: 4 }}>
          <OfferBadge status={o.status} />
        </View>
      </View>
    </Pressable>
  );
}

type Entry = { kind: "head"; key: TKey; n: number } | { kind: "offer"; offer: Offer };

function Offers() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const [shelf, setShelf] = useState<OfferShelf>("active");
  // Иккала қути битта сўров билан: тепадаги тугмаларда фаол таклифлар сони кўринади.
  const { data, error, loading, refreshing, reload } = useFocusLoad(() => api.offers("all"), [user?.id]);

  const inBox = (b: "incoming" | "outgoing") => (data ?? []).filter((o) => (b === "incoming" ? o.toUser.id : o.fromUser.id) === user?.id);
  const list = inBox(box);
  const count = (b: "incoming" | "outgoing", sh: OfferShelf) => inBox(b).filter((o) => offerShelf(o) === sh).length;
  const entries: Entry[] = groupOffers(list, shelf).flatMap((g) => [
    { kind: "head" as const, key: g.key, n: g.offers.length },
    ...g.offers.map((offer) => ({ kind: "offer" as const, offer })),
  ]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", margin: 12, marginBottom: 8, backgroundColor: "#e7e5e4", borderRadius: 12, padding: 4 }}>
        {(["incoming", "outgoing"] as const).map((b) => {
          const n = count(b, "active");
          return (
            <Pressable key={b} onPress={() => setBox(b)} style={{ flex: 1, flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 9, borderRadius: 9, backgroundColor: box === b ? "#fff" : "transparent", alignItems: "center" }}>
              <Text style={{ fontWeight: "600", color: box === b ? colors.text : colors.muted }}>{b === "incoming" ? t("offers.incoming") : t("offers.outgoing")}</Text>
              {n > 0 && (
                <View style={{ backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{n}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {list.length > 0 && (
        <View style={{ flexDirection: "row", marginHorizontal: 12, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          {(["active", "archive"] as const).map((sh) => (
            <Pressable key={sh} onPress={() => setShelf(sh)} style={{ flex: 1, alignItems: "center", paddingVertical: 10, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: shelf === sh ? colors.brand : "transparent" }}>
              <Text style={{ fontWeight: "700", color: shelf === sh ? colors.text : colors.muted }}>
                {sh === "active" ? t("offers.active") : t("offers.archive")} ({count(box, sh)})
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(e) => (e.kind === "head" ? e.key : e.offer.id)}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24, gap: 10 }}
          renderItem={({ item: e }) =>
            e.kind === "head" ? (
              <Text style={[s.muted, { fontWeight: "700", marginTop: 4 }]}>{t(e.key)} · {e.n}</Text>
            ) : (
              <Row o={e.offer} incoming={box === "incoming"} />
            )
          }
          ListEmptyComponent={
            list.length ? (
              <Text style={[s.muted, { textAlign: "center", paddingVertical: 40 }]}>{shelf === "active" ? t("offers.emptyActive") : t("offers.emptyArchive")}</Text>
            ) : (
              <Empty
                title={box === "incoming" ? t("offers.emptyIn") : t("offers.emptyOut")}
                text={box === "incoming" ? t("offers.emptyInText") : t("offers.emptyOutText")}
              />
            )
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand} />}
        />
      )}
    </View>
  );
}

export default function OffersScreen() {
  return (
    <RequireAuth>
      <Offers />
    </RequireAuth>
  );
}
