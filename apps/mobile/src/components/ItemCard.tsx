import { districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item } from "@obmen/shared";
import { router } from "expo-router";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useAuth } from "../lib/auth";
import { HeartButton } from "../lib/favorites";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/plain";
import { KIND_COLORS, colors, radius } from "../lib/theme";
import { ItemBadge, ItemPhoto } from "./ui";

export function ItemCard({ item, showStatus }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  const kind = item.free ? "free" : item.kind || "swap";
  return (
    <Pressable onPress={() => router.push(`/items/${item.id}`)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.pad }}>
        <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 1 }} />
        {showStatus && (
          <View style={{ position: "absolute", top: 8, left: 8, right: 44, alignItems: "flex-start" }}>
            <ItemBadge status={item.status} deal={item.deal} />
          </View>
        )}
      </View>
      {!mine && <HeartButton itemId={item.id} size="small" style={{ position: "absolute", top: 8, right: 8 }} />}
      <View style={{ paddingHorizontal: 4 }}>
        <Text numberOfLines={1} style={{ marginTop: 10, fontSize: 16.5, fontWeight: "600", color: (KIND_COLORS[kind] ?? KIND_COLORS.swap).fg }}>{price ?? plain(kindLabel(kind, lang))}</Text>
        <Text numberOfLines={2} style={{ marginTop: 3, fontSize: 15, lineHeight: 20, color: colors.text }}>{itemText(item, user?.id).title}</Text>
        <Text numberOfLines={1} style={{ marginTop: 4, fontSize: 12.5, color: colors.muted }}>
          {note ? `${note}, ` : ""}
          {item.district ? districtName(item.city, item.district, lang) : regionLabel(item.city, lang)}, {timeAgo(item.createdAt, lang)}
        </Text>
      </View>
    </Pressable>
  );
}
