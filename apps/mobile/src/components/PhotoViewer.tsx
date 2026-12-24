import { useRef, useState } from "react";
import { Animated, Dimensions, FlatList, Image, Modal, PanResponder, StatusBar, View, type GestureResponderEvent } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "../lib/i18n";

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;

const distance = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
};

/**
 * Битта расм: икки бармоқ билан катталаштириш, катталашганда бир бармоқ билан суриш,
 * икки марта босиш — катталаштириш/асл ҳолига қайтариш. Фақат JS (янги APK шарт эмас).
 */
function ZoomableImage({ uri, width, height, onZoomChange }: { uri: string; width: number; height: number; onZoomChange: (zoomed: boolean) => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  // Жорий қийматлар (Animated.Value'дан ўқиш қийин бўлгани учун алоҳида сақланади).
  const cur = useRef({ scale: 1, x: 0, y: 0 });
  const start = useRef({ scale: 1, x: 0, y: 0, dist: 0, pinching: false });
  const lastTap = useRef(0);

  const clamp = (s: number, x: number, y: number) => {
    const maxX = ((s - 1) * width) / 2;
    const maxY = ((s - 1) * height) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  };
  const apply = (s: number, x: number, y: number, animate = false) => {
    const c = clamp(s, x, y);
    cur.current = { scale: s, x: c.x, y: c.y };
    if (animate) {
      Animated.parallel([
        Animated.timing(scale, { toValue: s, duration: 180, useNativeDriver: true }),
        Animated.timing(tx, { toValue: c.x, duration: 180, useNativeDriver: true }),
        Animated.timing(ty, { toValue: c.y, duration: 180, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(s);
      tx.setValue(c.x);
      ty.setValue(c.y);
    }
    onZoomChange(s > 1.01);
  };

  const responder = useRef(
    PanResponder.create({
      // Катталашмаган расмда бир бармоқ ҳаракати варақлашга қолади (ёнга суриш — кейинги расм).
      onStartShouldSetPanResponder: (e) => e.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponder: (e, g) =>
        e.nativeEvent.touches.length === 2 || (cur.current.scale > 1.01 && (Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        start.current = { ...cur.current, dist: e.nativeEvent.touches.length === 2 ? distance(e) : 0, pinching: e.nativeEvent.touches.length === 2 };
      },
      onPanResponderMove: (e, g) => {
        const touches = e.nativeEvent.touches.length;
        if (touches === 2) {
          if (!start.current.pinching) {
            start.current = { ...cur.current, dist: distance(e), pinching: true };
            return;
          }
          const s = Math.max(1, Math.min(MAX_SCALE, start.current.scale * (distance(e) / start.current.dist)));
          apply(s, start.current.x, start.current.y);
        } else if (touches === 1 && cur.current.scale > 1.01) {
          if (start.current.pinching) {
            // Бир бармоқ кўтарилди: суриш шу жойдан бошланади.
            start.current = { ...cur.current, dist: 0, pinching: false };
            return;
          }
          apply(cur.current.scale, start.current.x + g.dx, start.current.y + g.dy);
        }
      },
      onPanResponderRelease: () => {
        if (cur.current.scale < 1.05) apply(1, 0, 0, true);
      },
    }),
  ).current;

  const onPress = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (cur.current.scale > 1.01) apply(1, 0, 0, true);
      else apply(DOUBLE_TAP_SCALE, 0, 0, true);
    } else {
      lastTap.current = now;
    }
  };

  return (
    <View style={{ width, height, overflow: "hidden", alignItems: "center", justifyContent: "center" }} {...responder.panHandlers}>
      <Pressable onPress={onPress} style={{ width, height }}>
        <Animated.View style={{ width, height, transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
          <Image source={{ uri }} style={{ width, height }} resizeMode="contain" />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Расмларни бутун экранда кўриш: ёнга суриб варақлаш, катталаштириш. «Орқага» ёки ✕ ёпади. */
export function PhotoViewer({ photos, index, onClose }: { photos: string[]; index: number; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height } = Dimensions.get("window");
  const [page, setPage] = useState(index);
  const [zoomed, setZoomed] = useState(false);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <FlatList
          data={photos}
          keyExtractor={(p) => p}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          initialScrollIndex={index}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => <ZoomableImage uri={item} width={width} height={height} onZoomChange={setZoomed} />}
        />
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: insets.top + 8, left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 }}
        >
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>{photos.length > 1 ? `${page + 1} / ${photos.length}` : ""}</Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: "#fff", fontSize: 20 }}>✕</Text>
          </Pressable>
        </View>
        <Text style={{ position: "absolute", bottom: insets.bottom + 14, left: 0, right: 0, textAlign: "center", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>
          {t("photo.zoomHint")}
        </Text>
      </View>
    </Modal>
  );
}
