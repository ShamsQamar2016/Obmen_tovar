import { CATEGORIES, type TKey } from "@obmen/shared";
import { Animated, ScrollView, StyleSheet, Text, View } from "react-native";
import { useI18n } from "../lib/i18n";
import { useLift, usePress3D } from "../lib/press3d";
import { colors } from "../lib/theme";
import { Art, Podium } from "./Art";
import { Pressable } from "./Pressable";

/*
 * Тоифалар: ҳар бири супада турган 3D буюм, танланганининг супаси сариқ. «Барчаси» ва «Текинга» билан
 * икки қатор бўлиб ёнга сурилади. Сайтдаги бош саҳифа билан бир хил кўриниш.
 */

export function CategoryTiles({
  value,
  onChange,
  free,
  onFree,
}: {
  value: string;
  onChange: (v: string) => void;
  /** «Текинга» плиткаси танланганми. */
  free: boolean;
  onFree: () => void;
}) {
  const { t } = useI18n();
  const tiles = ["", "free", ...CATEGORIES.map((c) => c.id as string)];
  // Икки қатор: юқорида ярми, пастда қолгани — чапдан ўнгга ўқилади.
  const half = Math.ceil(tiles.length / 2);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.scroll} contentContainerStyle={st.content}>
      <View style={st.rows}>
        {[tiles.slice(0, half), tiles.slice(half)].map((row, ri) => (
          <View key={ri} style={st.row}>
            {row.map((id) => {
              const isFree = id === "free";
              const active = isFree ? free : !free && id === value;
              return (
                <Tile
                  key={id || "all"}
                  id={id}
                  label={isFree ? t("free.tile") : id ? t(`cat.${id}` as TKey) : t("home.allCategories")}
                  active={active}
                  onPress={() => (isFree ? onFree() : onChange(active ? "" : id))}
                />
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Битта тоифа: босганда буюм супага ботади, танлангани кўтарилиб туради. */
function Tile({ id, label, active, onPress }: { id: string; label: string; active: boolean; onPress: () => void }) {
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
      <Podium width={76} sun={active}>
        <Animated.View
          style={{
            transform: [
              { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) },
              { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
            ],
          }}
        >
          <Animated.View style={press.style}>{id ? <Art id={id} size={62} /> : <AllMark />}</Animated.View>
        </Animated.View>
      </Podium>
      <Text numberOfLines={2} style={[st.label, active && st.labelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** «Барча тоифалар»: тўртта буюм бирга. */
function AllMark() {
  return (
    <View style={{ width: 62, height: 62, flexDirection: "row", flexWrap: "wrap" }}>
      {["electronics", "sport", "kids", "transport"].map((id) => (
        <View key={id} style={{ width: 31, height: 31, alignItems: "center", justifyContent: "center" }}>
          <Art id={id} size={35} />
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { marginHorizontal: -12, marginBottom: 14 },
  content: { paddingHorizontal: 12, paddingTop: 6 },
  rows: { gap: 14 },
  row: { flexDirection: "row", gap: 4 },
  tile: { width: 84, alignItems: "center", gap: 7 },
  label: { fontSize: 12.5, lineHeight: 15, fontWeight: "500", color: colors.body, textAlign: "center" },
  labelActive: { color: colors.ink, fontWeight: "800" },
});
