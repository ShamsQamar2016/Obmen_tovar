import { describeCash, timeAgo, type Offer } from "@obmen/shared";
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

function Offers() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const { data, error, loading, refreshing, reload } = useFocusLoad(() => api.offers(box), [box, user?.id]);
  const sorted = [...(data ?? [])].sort((a, b) => {
    const open = (o: Offer) => (o.status === "PENDING" || o.status === "ACCEPTED" ? 0 : 1);
    return open(a) - open(b);
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", margin: 12, backgroundColor: "#e7e5e4", borderRadius: 12, padding: 4 }}>
        {(["incoming", "outgoing"] as const).map((b) => (
          <Pressable key={b} onPress={() => setBox(b)} style={{ flex: 1, paddingVertical: 9, borderRadius: 9, backgroundColor: box === b ? "#fff" : "transparent", alignItems: "center" }}>
            <Text style={{ fontWeight: "600", color: box === b ? colors.text : colors.muted }}>{b === "incoming" ? t("offers.incoming") : t("offers.outgoing")}</Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24, gap: 10 }}
          renderItem={({ item }) => <Row o={item} incoming={box === "incoming"} />}
          ListEmptyComponent={
            <Empty
              title={box === "incoming" ? t("offers.emptyIn") : t("offers.emptyOut")}
              text={box === "incoming" ? t("offers.emptyInText") : t("offers.emptyOutText")}
            />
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
