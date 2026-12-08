import { regionLabel, timeAgo, type Item } from "@obmen/shared";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useAuth } from "../lib/auth";
import { HeartButton } from "../lib/favorites";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { ItemBadge, ItemPhoto, s } from "./ui";

/** Расм бурчагидаги белги: 🎁 — текинга берилади, яшил скрепка — алмашиш учун. */
export function KindMark({ free, label }: { free: boolean; label: string }) {
  const base = { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", borderWidth: 2, elevation: 2 } as const;
  return free ? (
    <View accessible accessibilityLabel={label} style={[base, { backgroundColor: "#fff", borderColor: "#fb7185" }]}>
      <Text style={{ fontSize: 17 }}>🎁</Text>
    </View>
  ) : (
    <View accessible accessibilityLabel={label} style={[base, { backgroundColor: "#16a34a", borderColor: "#fff" }]}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <Path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
      </Svg>
    </View>
  );
}

export function ItemCard({ item, showStatus }: { item: Item; showStatus?: boolean }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  return (
    <Pressable onPress={() => router.push(`/items/${item.id}`)} style={({ pressed }) => [s.card, { flex: 1, overflow: "hidden", opacity: pressed ? 0.9 : 1 }]}>
      <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 4 / 3 }} />
      {showStatus && (
        <View style={{ position: "absolute", top: 8, left: 8, right: 48, alignItems: "flex-start" }}>
          <ItemBadge status={item.status} deal={item.deal} />
        </View>
      )}
      <View pointerEvents="none" style={{ position: "absolute", top: 8, right: 8 }}>
        <KindMark free={item.free} label={t(item.free ? "item.kindFree" : "item.kindSwap")} />
      </View>
      {!mine && <HeartButton itemId={item.id} style={{ position: "absolute", top: 8, right: 48 }} />}
      <View style={{ padding: 10 }}>
        <Text numberOfLines={1} style={{ fontWeight: "600", fontSize: 15, color: colors.text }}>{item.title}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6, gap: 6 }}>
          <Text numberOfLines={1} style={[s.muted, { fontSize: 11, flex: 1 }]}>📍 {regionLabel(item.city, lang)}</Text>
          <Text style={[s.muted, { fontSize: 11 }]}>{timeAgo(item.createdAt, lang)}</Text>
        </View>
      </View>
    </Pressable>
  );
}
