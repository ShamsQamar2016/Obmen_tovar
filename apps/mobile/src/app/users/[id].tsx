import { formatDate, formatSum, itemText, regionLabel } from "@obmen/shared";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { Text } from "../../components/Text";
import { Pressable } from "../../components/Pressable";
import { ItemCard } from "../../components/ItemCard";
import { RatingBadge, ReviewCard } from "../../components/Reviews";
import { ReportButton } from "../../components/ReportButton";
import { Avatar, Button, ErrorView, ItemPhoto, Loading, NotFoundView, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user: me } = useAuth();
  const { t, lang } = useI18n();
  const { data, error, notFound, loading, reload } = useFocusLoad(async () => {
    const [profile, chain] = await Promise.all([api.user(id), api.chain(id)]);
    return { ...profile, chain };
  }, [id]);

  if (loading) return <Loading />;
  if (notFound) return <NotFoundView title={t("notFound.userTitle")} />;
  if (error || !data) return <ErrorView message={error ?? t("err.notFound")} onRetry={reload} />;
  const { user, bio, items, chain, rating, reviews } = data;
  const isMe = me?.id === id;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Avatar name={user.name} url={user.avatarUrl} size={80} />
        <Text style={s.h1}>{user.name}</Text>
        <Text style={s.muted}>{user.city ? `${regionLabel(user.city, lang)} · ` : ""}{t("item.memberSince", { date: formatDate(user.createdAt, lang) })}</Text>
        <RatingBadge rating={rating} />
        {bio ? <Text style={{ textAlign: "center", color: colors.body }}>{bio}</Text> : null}
        {!isMe && (
          <View style={{ alignSelf: "center" }}>
            <ReportButton target={{ userId: user.id }} ownerId={user.id} />
          </View>
        )}
      </View>

      <View style={[s.card, { padding: 14 }]}>
        <Text style={s.h2}>{isMe ? t("chain.mine") : t("chain.of", { name: user.name })}</Text>
        <Text style={[s.muted, { marginBottom: 12 }]}>{t("chain.subtitle", { n: chain.length })}</Text>
        {chain.length === 0 ? (
          <Text style={s.muted}>{isMe ? t("chain.emptyMine") : t("chain.emptyOther")}</Text>
        ) : (
          <View>
            <Pressable onPress={() => router.push(`/items/${chain[0].gave.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <ItemPhoto item={chain[0].gave} small style={{ width: 56, height: 56, borderRadius: 14, borderWidth: 3, borderColor: colors.brandSoft }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.brand, fontSize: 12, fontWeight: "700" }}>{t("chain.start")}</Text>
                <Text style={{ fontWeight: "600", color: colors.text }}>{itemText(chain[0].gave).title}</Text>
              </View>
            </Pressable>
            {chain.map((l, i) => (
              <View key={l.tradeId}>
                <View style={{ marginLeft: 27, borderLeftWidth: 2, borderStyle: "dashed", borderColor: colors.clip, paddingLeft: 16, paddingVertical: 8 }}>
                  <Text style={[s.muted, { fontSize: 12 }]}>
                    {t("chain.step", { n: i + 1 })} · {formatDate(l.date, lang)} · {t("chain.with", { name: l.partner.name })}
                    {l.cash ? ` · ${t(l.cash > 0 ? "chain.gaveCash" : "chain.gotCash", { sum: formatSum(Math.abs(l.cash), lang) })}` : ""}
                  </Text>
                </View>
                <Pressable onPress={() => router.push(`/items/${l.got.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <ItemPhoto item={l.got} small style={{ width: 56, height: 56, borderRadius: 14, borderWidth: i === chain.length - 1 ? 3 : 0, borderColor: colors.brand }} />
                  <View style={{ flex: 1 }}>
                    {i === chain.length - 1 && <Text style={{ color: colors.green, fontSize: 12, fontWeight: "700" }}>{t("chain.now")}</Text>}
                    <Text style={{ fontWeight: "600", color: colors.text }}>{itemText(l.got).title}</Text>
                  </View>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={s.h2}>{isMe ? t("user.myActiveItems") : t("user.activeItems")}</Text>
      {items.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {items.map((i) => (
            <View key={i.id} style={{ width: "48%" }}>
              <ItemCard item={i} />
            </View>
          ))}
        </View>
      ) : isMe ? (
        <View style={[s.card, { padding: 14, gap: 12 }]}>
          <Text style={s.muted}>{t("user.noItemsMine")}</Text>
          <Button title={t("user.toMyItems")} onPress={() => router.push("/(tabs)/my")} />
        </View>
      ) : (
        <Text style={s.muted}>{t("user.noItems")}</Text>
      )}
      {reviews.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={s.h2}>
            {t("review.listTitle")} <Text style={s.muted}>({rating.count})</Text>
          </Text>
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
