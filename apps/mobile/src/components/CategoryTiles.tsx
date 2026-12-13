import { CATEGORIES, type TKey } from "@obmen/shared";
import { Animated, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import Svg, { Path, Rect } from "react-native-svg";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { useLift, usePress3D } from "../lib/press3d";

/*
 * Тоифалар: катта квадрат плиткалар (белги + ном), «Барчаси» ва «🎁 Текинга» билан; икки қатор бўлиб ёнга сурилади.
 * Сайтдаги бош саҳифа билан бир хил кўриниш.
 */

type Tile = { id: string; icon: string };

export function CategoryTiles({
  value,
  onChange,
  free,
  onFree,
}: {
  value: string;
  onChange: (v: string) => void;
  /** «🎁 Текинга» плиткаси танланганми. */
  free: boolean;
  onFree: () => void;
}) {
  const { t } = useI18n();
  const tiles: Tile[] = [{ id: "", icon: "" }, { id: "free", icon: "🎁" }, ...CATEGORIES];
  // Икки қатор: юқорида 7 та, пастда қолгани — чапдан ўнгга ўқилади.
  const half = Math.ceil(tiles.length / 2);
  const rows: Tile[][] = [tiles.slice(0, half), tiles.slice(half)];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.scroll} contentContainerStyle={st.content}>
      <View style={st.rows}>
        {rows.map((row, ri) => (
          <View key={ri} style={st.row}>
            {row.map((c) => {
              const isFree = c.id === "free";
              const active = isFree ? free : !free && c.id === value;
              const label = isFree ? t("free.tile") : c.id ? t(`cat.${c.id}` as TKey) : t("home.allCategories");
              return (
                <Tile
                  key={c.id || "all"}
                  tile={c}
                  label={label}
                  active={active}
                  onPress={() => (isFree ? onFree() : onChange(active ? "" : c.id))}
                />
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Битта плитка: 3D «тугма» — остида қалинлик, босганда ботади, танлангани кўтарилиб, яшил нур билан ажралади. */
function Tile({ tile: c, label, active, onPress }: { tile: Tile; label: string; active: boolean; onPress: () => void }) {
  const press = usePress3D(1);
  const lift = useLift(active);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={st.tile}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
            { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
          ],
        }}
      >
        <Animated.View style={[st.box, active ? st.boxActive : st.boxIdle, press.style]}>
          {c.id ? (
            <Animated.Text style={[st.emoji, { transform: [{ scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }]}>{c.icon}</Animated.Text>
          ) : (
            <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={2.2} strokeLinejoin="round">
              <Rect x={3.5} y={3.5} width={7} height={7} rx={2} />
              <Rect x={13.5} y={13.5} width={7} height={7} rx={2} />
              <Rect x={3.5} y={13.5} width={7} height={7} rx={2} />
              <Path d="M17 3.5v7M13.5 7h7" strokeLinecap="round" />
            </Svg>
          )}
        </Animated.View>
      </Animated.View>
      <Text numberOfLines={2} style={[st.label, active && st.labelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const shadow = Platform.select({
  ios: { shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  android: { elevation: 1 },
  default: { boxShadow: "0 1px 3px rgba(0,0,0,0.06)" },
});

const glow = Platform.select({
  ios: { shadowColor: colors.brand, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  android: { elevation: 8, shadowColor: colors.brand },
  default: { boxShadow: "0 10px 18px -6px rgba(22,163,74,0.55)" },
});

const st = StyleSheet.create({
  scroll: { marginHorizontal: -12, marginBottom: 12 },
  content: { paddingHorizontal: 12 },
  rows: { gap: 10 },
  row: { flexDirection: "row", gap: 6 },
  tile: { width: 78, alignItems: "center", gap: 6, paddingTop: 4 },
  box: { width: 66, height: 66, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  // Пастки қалин чегара — тугманинг «қалинлиги» (3D).
  boxIdle: { backgroundColor: "#fff", borderWidth: 1, borderBottomWidth: 4, borderColor: colors.border, borderBottomColor: "#d6d3d1", ...shadow },
  boxActive: { backgroundColor: colors.brandSoft, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.brand, borderBottomColor: colors.brandDark, ...glow },
  emoji: { fontSize: 30 },
  label: { fontSize: 11.5, lineHeight: 14, fontWeight: "500", color: "#44403c", textAlign: "center" },
  labelActive: { color: colors.brandDark, fontWeight: "700" },
});
