import { districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item } from "@obmen/shared";
import { router } from "expo-router";
import { Animated, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { BrandMark } from "./BrandTitle";
import { useAuth } from "../lib/auth";
import { HeartButton } from "../lib/favorites";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { usePress3D } from "../lib/press3d";
import { ItemBadge, ItemPhoto, s } from "./ui";

/** Расмнинг пастки чап бурчагидаги кичик, оч белги: 🎁 — текинга берилади, скрепка (бренд белгиси) — алмашиш учун. */
export function KindMark({ free, kind, label }: { free: boolean; kind?: string; label: string }) {
  const base = { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center", overflow: "hidden", opacity: 0.85 } as const;
  if (kind === "sale" || kind === "rent") {
    return (
      <View accessible accessibilityLabel={label} style={[base, { backgroundColor: "rgba(255,255,255,0.85)" }]}>
        <Text style={{ fontSize: 13 }}>{kind === "sale" ? "💰" : "🔑"}</Text>
      </View>
    );
  }
  return free ? (
    <View accessible accessibilityLabel={label} style={[base, { backgroundColor: "rgba(255,255,255,0.85)" }]}>
      <Text style={{ fontSize: 13 }}>🎁</Text>
    </View>
  ) : (
    <View accessible accessibilityLabel={label} style={base}>
      <BrandMark size={24} />
    </View>
  );
}

export function ItemCard({ item, showStatus }: { item: Item; showStatus?: boolean }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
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
      <View>
        <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 4 / 3 }} />
        <View pointerEvents="none" style={{ position: "absolute", left: 6, bottom: 6 }}>
          <KindMark
            free={item.free}
            kind={item.kind}
            label={item.kind === "sale" || item.kind === "rent" ? kindLabel(item.kind, lang) : t(item.free ? "item.kindFree" : "item.kindSwap")}
          />
        </View>
      </View>
      {showStatus && (
        <View style={{ position: "absolute", top: 8, left: 8, right: 44, alignItems: "flex-start" }}>
          <ItemBadge status={item.status} deal={item.deal} />
        </View>
      )}
      {!mine && <HeartButton itemId={item.id} size="small" style={{ position: "absolute", top: 6, right: 6 }} />}
      <View style={{ padding: 10 }}>
        <Text numberOfLines={1} style={{ fontWeight: "600", fontSize: 15, color: colors.text }}>{itemText(item, user?.id).title}</Text>
        {price && (
          <Text numberOfLines={1} style={{ fontWeight: "800", fontSize: 15, color: colors.text, marginTop: 3 }}>
            {price}
            {note ? <Text style={{ fontWeight: "400", fontSize: 11, color: "#78716c" }}>{`  ${note}`}</Text> : null}
          </Text>
        )}
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6, gap: 6 }}>
          <Text numberOfLines={1} style={[s.muted, { fontSize: 11, flex: 1 }]}>📍 {regionLabel(item.city, lang)}{item.district ? `, ${districtName(item.city, item.district, lang)}` : ""}</Text>
          <Text style={[s.muted, { fontSize: 11 }]}>{timeAgo(item.createdAt, lang)}</Text>
        </View>
      </View>
    </Pressable>
    </Animated.View>
  );
}
