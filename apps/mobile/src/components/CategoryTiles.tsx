import { CATEGORIES, type TKey } from "@obmen/shared";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { TILES } from "./Art";
import { Pressable } from "./Pressable";
import { Fade } from "./Sky";
import { Text } from "./Text";

/*
 * Тоифалар: жилоланган пўлат тугмалар, ҳар бирининг устида ўша тоифанинг буюми турибди (сайт билан бир хил расмлар).
 * «Барчаси» ва «Текинга» билан икки қатор бўлиб ёнга сурилади.
 */

export function CategoryTiles({
  value,
  onChange,
  onAll,
  free,
  onFree,
}: {
  value: string;
  onChange: (v: string) => void;
  /** «Барчаси»: тоифа ҳам, «Текинга» ҳам бекор бўлади. */
  onAll: () => void;
  /** «Текинга» плиткаси танланганми. */
  free: boolean;
  onFree: () => void;
}) {
  const { t } = useI18n();
  const tiles = ["", "free", ...CATEGORIES.map((c) => c.id as string)];
  // Устма-уст жуфтлар: сайтдаги каби биринчи устунда «Барчаси» ва «Текинга».
  const pairs = Array.from({ length: Math.ceil(tiles.length / 2) }, (_, i) => tiles.slice(i * 2, i * 2 + 2));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.scroll} contentContainerStyle={st.content}>
      {pairs.map((pair) => (
        <View key={pair[0] || "all"} style={{ gap: GAP }}>
          {pair.map((id) => {
            const isFree = id === "free";
            const active = isFree ? free : id ? id === value : !free && !value;
            return (
              <Tile
                key={id || "all"}
                id={id || "all"}
                label={isFree ? t("free.tile") : id ? t(`cat.${id}` as TKey) : t("home.allCategories")}
                active={active}
                onPress={() => (isFree ? onFree() : id ? onChange(active ? "" : id) : onAll())}
              />
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

function Tile({ id, label, active, onPress }: { id: string; label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [st.ring, active && st.ringOn, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <View style={st.tile}>
        <Image source={TILES[id]} fadeDuration={0} style={{ width: W, height: H }} />
        <View style={st.foot}>
          <Fade stops={[[0, "#eef3f6", 0], [0.62, "#eef3f6", 0.92], [1, "#eef3f6", 0.94]]} />
          <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={st.label}>{label}</Text>
        </View>
        {/* Пўлатнинг ялтироқ қирраси. */}
        <View pointerEvents="none" style={st.edge} />
      </View>
    </Pressable>
  );
}

const W = 112;
const H = 140;
const GAP = 8;
const st = StyleSheet.create({
  scroll: { marginHorizontal: -12, marginBottom: 18 },
  content: { paddingHorizontal: 9, paddingVertical: 4, gap: GAP - 4 },
  ring: { borderRadius: 23, borderWidth: 2.5, padding: 2.5, borderColor: "transparent" },
  ringOn: { borderColor: colors.ink },
  tile: { width: W, height: H, borderRadius: 18, overflow: "hidden", backgroundColor: "#b9c1c7" },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, minHeight: 58, justifyContent: "flex-end", paddingHorizontal: 10, paddingBottom: 9, paddingTop: 20 },
  label: { fontSize: 13, lineHeight: 15.5, fontWeight: "600", color: colors.ink },
  edge: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.75)" },
});
