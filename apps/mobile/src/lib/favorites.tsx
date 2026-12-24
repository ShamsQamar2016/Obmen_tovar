import { router } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Modal, View, type ViewStyle } from "react-native";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Display } from "../components/Display";
import { Button } from "../components/ui";
import { api } from "./api";
import { useAuth } from "./auth";
import { failure } from "./haptics";
import { useI18n } from "./i18n";
import { colors } from "./theme";

const HEART = colors.clip;

interface FavState {
  ids: Set<string>;
  /** ID'лар сервердан юкландими (сараланганлар экрани учун). */
  ready: boolean;
  isFav: (id: string) => boolean;
  toggle: (id: string) => void;
}

const FavContext = createContext<FavState | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const [prompt, setPrompt] = useState(false);
  /** Кирмасдан юракча босилган эълон: кириб бўлгач сараланганларга қўшилади. */
  const pending = useRef<string | null>(null);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    setReady(false);
    if (!user) {
      setIds(new Set());
      return;
    }
    let alive = true;
    (async () => {
      const p = pending.current;
      pending.current = null;
      if (p) await api.setFavorite(p, true).catch(() => {});
      const list = await api.favoriteIds().catch(() => null);
      if (alive && list) {
        setIds(new Set(list));
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(
    (id: string) => {
      if (!user) {
        pending.current = id;
        setPrompt(true);
        return;
      }
      if (busy.current.has(id)) return;
      busy.current.add(id);
      const on = !ids.has(id);
      const apply = (value: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (value) next.add(id);
          else next.delete(id);
          return next;
        });
      apply(on);
      api
        .setFavorite(id, on)
        .catch(() => {
          failure();
          apply(!on);
        })
        .finally(() => busy.current.delete(id));
    },
    [user, ids],
  );

  return (
    <FavContext.Provider value={{ ids, ready, isFav: (id) => ids.has(id), toggle }}>
      {children}
      <FavLoginPrompt
        visible={prompt}
        onClose={() => {
          pending.current = null;
          setPrompt(false);
        }}
        onLogin={() => {
          setPrompt(false);
          router.push("/login");
        }}
      />
    </FavContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavContext);
  if (!ctx) throw new Error("useFavorites must be used inside FavoritesProvider");
  return ctx;
}

export function HeartIcon({ filled, size = 22, color }: { filled: boolean; size?: number; color?: string }) {
  const c = color ?? (filled ? HEART : colors.text);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z"
        fill={filled ? c : "none"}
        stroke={c}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Юракча тугмаси. `overlay` — расм устида оқ доирада; `plain` — эълон саҳифасида. */
export function HeartButton({ itemId, variant = "overlay", size, style }: { itemId: string; variant?: "overlay" | "plain"; size?: "small"; style?: ViewStyle }) {
  const { isFav, toggle } = useFavorites();
  const { t } = useI18n();
  const on = isFav(itemId);
  const box: ViewStyle =
    variant === "overlay"
      ? size === "small"
        ? { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.85)" }
        : { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.92)", elevation: 2, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } }
      : { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card };
  return (
    <Pressable
      onPress={() => toggle(itemId)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? t("fav.remove") : t("fav.add")}
      style={({ pressed }) => [box, { alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.88 : 1 }] }, style]}
    >
      <HeartIcon filled={on} size={variant === "overlay" ? (size === "small" ? 18 : 20) : 24} />
    </Pressable>
  );
}

function FavLoginPrompt({ visible, onClose, onLogin }: { visible: boolean; onClose: () => void; onLogin: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(12,26,36,0.55)", justifyContent: "flex-end" }}>
        <Pressable onPress={() => {}} haptic={false} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 + insets.bottom, alignItems: "center" }}>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("fav.promptLater")} style={{ position: "absolute", right: 14, top: 12, padding: 6 }}>
            <Text style={{ fontSize: 24, color: colors.muted }}>×</Text>
          </Pressable>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.clipSoft, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
            <HeartIcon filled size={40} />
          </View>
          <Display size={22} style={{ textAlign: "center" }}>{t("fav.promptTitle")}</Display>
          <Text style={{ fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 8, lineHeight: 21 }}>{t("fav.promptText")}</Text>
          <Button title={t("fav.promptLogin")} onPress={onLogin} style={{ alignSelf: "stretch", marginTop: 22 }} />
          <Button title={t("fav.promptLater")} variant="ghost" onPress={onClose} style={{ alignSelf: "stretch", marginTop: 8 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
