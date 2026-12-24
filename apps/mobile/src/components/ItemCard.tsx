import { districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item } from "@obmen/shared";
import { router } from "expo-router";
import { Animated, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { useAuth } from "../lib/auth";
import { HeartButton } from "../lib/favorites";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/motion";
import { colors } from "../lib/theme";
import { usePress3D } from "../lib/press3d";
import { KindTag } from "./KindTag";
import { ItemBadge, ItemPhoto, s } from "./ui";

export function ItemCard({ item, showStatus }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  const kind = item.free ? "free" : item.kind || "swap";
  // Босганда карточка бироз ботади (3D), қўйиб юборилганда қайтади.
  const press = usePress3D(0.5);
  return (
    <Animated.View style={[{ flex: 1 }, press.style]}>
      <Pressable
        onPress={() => router.push(`/items/${item.id}`)}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[s.card, { flex: 1, overflow: "hidden" }]}
      >
        <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 1 }} />
        {showStatus && (
          <View style={{ position: "absolute", top: 8, left: 8, right: 44, alignItems: "flex-start" }}>
            <ItemBadge status={item.status} deal={item.deal} />
          </View>
        )}
        {!mine && <HeartButton itemId={item.id} size="small" style={{ position: "absolute", top: 6, right: 6 }} />}
        <View style={{ paddingHorizontal: 10, paddingBottom: 10 }}>
          {/* Ёрлиқ расмнинг пастки четига илиниб туради: нарх ёки эълон тури. */}
          <KindTag kind={kind} label={price ?? plain(kindLabel(kind, lang))} style={{ marginTop: -15, marginBottom: 7 }} />
          <Text numberOfLines={2} style={{ fontWeight: "600", fontSize: 15, lineHeight: 19, minHeight: 38, color: colors.text }}>{itemText(item, user?.id).title}</Text>
          {note ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 1 }}>{note}</Text> : null}
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.muted, marginTop: 6 }}>
            {regionLabel(item.city, lang)}
            {item.district ? `, ${districtName(item.city, item.district, lang)}` : ""}
          </Text>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 1 }}>{timeAgo(item.createdAt, lang)}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}
