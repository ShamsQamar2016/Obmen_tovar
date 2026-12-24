import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Platform, StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import Svg, { Path } from "react-native-svg";
import { colors } from "../lib/theme";

/*
 * Пастки меню (сайтдаги сарлавҳа тугмалари билан бир услубда):
 * ҳар бўлимнинг ўз белгиси «плитка» ичида, фаол бўлим яшил плитка ва оч яшил фонда,
 * ўртада — катта сариқ «＋» тугмаси (саҳнадаги супа каби, остида қалинлиги бор).
 */

export type TabIcon = "home" | "box" | "plus" | "swap" | "user";

const PATHS: Record<TabIcon, string[]> = {
  home: ["M3 10.5 12 3l9 7.5", "M5 9v11h5v-6h4v6h5V9"],
  box: ["M21 8 12 3 3 8v8l9 5 9-5V8Z", "m3 8 9 5 9-5", "M12 13v8", "m7.5 5.5 9 5"],
  plus: ["M12 5v14", "M5 12h14"],
  swap: ["M7 4 3 8l4 4", "M3 8h13a4 4 0 0 1 4 4", "m17 20 4-4-4-4", "M21 16H8a4 4 0 0 1-4-4"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 21a8 8 0 0 1 16 0"],
};

/** Экран номидан белги: (tabs)/_layout.tsx'даги name билан мос. */
const ICON_BY_ROUTE: Record<string, TabIcon> = { index: "home", my: "box", new: "plus", offers: "swap", profile: "user" };

function Icon({ name, color, size = 20, stroke = 2 }: { name: TabIcon; color: string; size?: number; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name].map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, i) => {
        const { options } = descriptors[route.key];
        const focused = state.index === i;
        const icon = ICON_BY_ROUTE[route.name] ?? "box";
        const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
        const badge = options.tabBarBadge;
        const onPress = () => {
          const ev = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
        };

        if (icon === "plus") {
          return (
            <Pressable key={route.key} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={s.item}>
              <View style={[s.plus, focused && s.plusFocused]}>
                <Icon name="plus" color={colors.ink} size={26} stroke={3} />
              </View>
              <Text style={[s.label, { color: focused ? colors.brandDark : colors.muted }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={1.1}>
                {label}
              </Text>
            </Pressable>
          );
        }

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={({ pressed }) => [s.item, focused && s.itemFocused, pressed && !focused && s.itemPressed]}
          >
            <View>
              <View style={[s.tile, focused ? s.tileFocused : s.tileIdle]}>
                <Icon name={icon} color={focused ? "#fff" : colors.muted} />
              </View>
              {badge !== undefined && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{typeof badge === "number" && badge > 99 ? "99+" : String(badge)}</Text>
                </View>
              )}
            </View>
            <Text style={[s.label, { color: focused ? colors.brandDark : colors.muted }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={1.1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const shadow = (color: string, opacity: number, radius: number, y: number, elevation: number) =>
  Platform.select({
    ios: { shadowColor: color, shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: y } },
    android: { elevation },
    default: { boxShadow: `0 ${y}px ${radius * 2}px rgba(5, 80, 20, ${opacity})` },
  });

const s = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    paddingTop: 8,
    paddingHorizontal: 8,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadow("#000", 0.06, 10, -2, 12),
  },
  item: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 6, borderRadius: 16 },
  itemFocused: { backgroundColor: colors.brandSoft },
  itemPressed: { backgroundColor: colors.bg },
  tile: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tileIdle: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  tileFocused: { backgroundColor: colors.brand, borderBottomWidth: 3, borderBottomColor: colors.brandDark },
  label: { fontSize: 11, fontWeight: "700", maxWidth: "100%" },
  plus: {
    width: 52,
    height: 52,
    marginTop: -22,
    borderRadius: 26,
    borderBottomWidth: 5,
    borderBottomColor: colors.sunDeep,
    backgroundColor: colors.sun,
    alignItems: "center",
    justifyContent: "center",
  },
  plusFocused: { borderBottomWidth: 2, transform: [{ translateY: 3 }] },
  badge: {
    position: "absolute",
    top: -7,
    right: -11,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.clip,
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
});
