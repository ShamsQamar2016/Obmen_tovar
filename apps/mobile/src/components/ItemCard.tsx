import { regionLabel, timeAgo, type Item } from "@obmen/shared";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../lib/auth";
import { HeartButton } from "../lib/favorites";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { ItemBadge, ItemPhoto, s } from "./ui";

export function ItemCard({ item, showStatus }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  return (
    <Pressable onPress={() => router.push(`/items/${item.id}`)} style={({ pressed }) => [s.card, { flex: 1, overflow: "hidden", opacity: pressed ? 0.9 : 1 }]}>
      <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 4 / 3 }} />
      {showStatus && (
        <View style={{ position: "absolute", top: 8, left: 8, right: 8, alignItems: "flex-start" }}>
          <ItemBadge status={item.status} deal={item.deal} />
        </View>
      )}
      {!mine && <HeartButton itemId={item.id} style={{ position: "absolute", top: 8, right: 8 }} />}
      <View style={{ padding: 10 }}>
        <Text numberOfLines={1} style={{ fontWeight: "600", fontSize: 15, color: colors.text }}>{item.title}</Text>
        {item.wants ? (
          <Text numberOfLines={1} style={{ fontSize: 13, color: "#57534e", marginTop: 2 }}>
            <Text style={{ color: colors.brand }}>⇄ </Text>
            {item.wants}
          </Text>
        ) : null}
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6, gap: 6 }}>
          <Text numberOfLines={1} style={[s.muted, { fontSize: 11, flex: 1 }]}>📍 {regionLabel(item.city, lang)}</Text>
          <Text style={[s.muted, { fontSize: 11 }]}>{timeAgo(item.createdAt, lang)}</Text>
        </View>
      </View>
    </Pressable>
  );
}
