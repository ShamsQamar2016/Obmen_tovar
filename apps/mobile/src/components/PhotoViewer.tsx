import { useEffect, useRef, useState } from "react";
import { Animated, Easing, FlatList, Modal, PanResponder, StatusBar, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "../lib/haptics";
import { useI18n } from "../lib/i18n";
import { TAP_SCALE, clampPose, follow, type Point, type Pose, type Size } from "../lib/zoom";

const HOME: Pose = { scale: 1, x: 0, y: 0 };

/** Бармоқлар ўртаси ва улар орасидаги масофа (битта бармоқда 0). */
function grip(e: GestureResponderEvent): { at: Point; spread: number; fingers: number } {
  const [a, b] = e.nativeEvent.touches;
  if (a && b) return { at: { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 }, spread: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY), fingers: 2 };
  return { at: { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, spread: 0, fingers: 1 };
}

/**
 * Битта расмнинг бармоқларга жавоби: икки бармоқ билан катталаштириш (бармоқлар ўртасидаги жой ўрнида қолади),
 * катталашганда бир бармоқ билан суриш (расм бармоққа эргашади, четида тўхтайди), икки марта босиш — ўша жойни
 * катталаштириш ёки асл ҳолига қайтариш. Асл ўлчамида ёнга суриш варақлашга қолади. Фақат JS, янги APK шарт эмас.
 */
class ZoomControl {
  scale = new Animated.Value(1);
  x = new Animated.Value(0);
  y = new Animated.Value(0);

  private box: Size = { width: 1, height: 1 };
  private image: Size | null = null;
  private onZoom: (zoomed: boolean) => void = () => {};
  private pose = HOME;
  private zoomed = false;
  private flying = false;
  /** Бармоқ сони ўзгарса, ҳисоб шу жойдан қайта бошланади: расм сакраб кетмайди. */
  private from: { pose: Pose; at: Point; spread: number; fingers: number } | null = null;
  private lastTap = { time: 0, x: 0, y: 0 };
  private down = { time: 0, moved: false };

  private report() {
    const zoomed = this.pose.scale > 1.01;
    if (zoomed !== this.zoomed) this.onZoom((this.zoomed = zoomed));
  }

  private put(p: Pose) {
    this.pose = p;
    this.scale.setValue(p.scale);
    this.x.setValue(p.x);
    this.y.setValue(p.y);
    this.report();
  }

  private fly(p: Pose, duration = 200) {
    this.pose = p;
    this.flying = true;
    const go = (value: Animated.Value, toValue: number) => Animated.timing(value, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    Animated.parallel([go(this.scale, p.scale), go(this.x, p.x), go(this.y, p.y)]).start(({ finished }) => finished && (this.flying = false));
    this.report();
  }

  /** Ойна ўлчами (телефон айлантирилса ҳам) ва расмнинг ўз ўлчами. */
  setup(box: Size, onZoom: (zoomed: boolean) => void) {
    this.box = box;
    this.onZoom = onZoom;
    this.stop();
    this.put(HOME);
  }

  setImage(size: Size) {
    if (size.width && size.height) this.image = size;
  }

  private stop() {
    if (!this.flying) return;
    this.flying = false;
    // Учиб бораётган расм ушланса, айнан кўриниб турган жойидан давом этади.
    this.scale.stopAnimation((scale) => (this.pose = { ...this.pose, scale }));
    this.x.stopAnimation((x) => (this.pose = { ...this.pose, x }));
    this.y.stopAnimation((y) => (this.pose = { ...this.pose, y }));
  }

  /** Икки марта босиш: ўша жой катталашади ёки расм асл ҳолига қайтади. */
  tapAt(at: Point) {
    const now = Date.now();
    const twice = now - this.lastTap.time < 300 && Math.hypot(at.x - this.lastTap.x, at.y - this.lastTap.y) < 40;
    this.lastTap = { time: twice ? 0 : now, ...at };
    if (!twice) return;
    this.stop();
    tap();
    if (this.pose.scale > 1.01) this.fly(HOME);
    else this.fly(follow(this.pose, at, at, TAP_SCALE, this.box, this.image));
  }

  responder = PanResponder.create({
    // Катталашган бўлса, ҳар қандай тегиш расмники; асл ўлчамида фақат икки бармоқ.
    onStartShouldSetPanResponderCapture: (e) => this.zoomed || e.nativeEvent.touches.length > 1,
    onMoveShouldSetPanResponderCapture: (e) => this.zoomed || e.nativeEvent.touches.length > 1,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => {
      this.stop();
      this.from = null;
      this.down = { time: Date.now(), moved: false };
    },
    onPanResponderMove: (e, g) => {
      const now = grip(e);
      if (now.fingers > 1 || Math.hypot(g.dx, g.dy) > 8) this.down.moved = true;
      if (!this.from || this.from.fingers !== now.fingers) {
        this.from = { pose: this.pose, ...now };
        return;
      }
      const { pose, at, spread } = this.from;
      this.put(follow(pose, at, now.at, spread ? (pose.scale * now.spread) / spread : pose.scale, this.box, this.image));
    },
    onPanResponderRelease: (e, g) => {
      const one = this.from?.fingers === 1;
      this.from = null;
      if (!this.down.moved && Date.now() - this.down.time < 300) return this.tapAt({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
      if (this.pose.scale < 1.05) return this.fly(HOME, 160);
      // Тез сурилса, шу томонга яна бир оз сирпаниб тўхтайди.
      if (one && Math.hypot(g.vx, g.vy) > 0.3) this.fly(clampPose({ ...this.pose, x: this.pose.x + g.vx * 140, y: this.pose.y + g.vy * 140 }, this.box, this.image), 320);
    },
    onPanResponderTerminate: () => (this.from = null),
  });
}

function ZoomableImage({ uri, width, height, onZoomChange }: { uri: string; width: number; height: number; onZoomChange: (zoomed: boolean) => void }) {
  const [zoom] = useState(() => new ZoomControl());
  useEffect(() => {
    zoom.setup({ width, height }, onZoomChange);
  }, [height, onZoomChange, width, zoom]);

  return (
    <View style={{ width, height, overflow: "hidden" }} {...zoom.responder.panHandlers}>
      <Pressable haptic={false} onPress={(e) => zoom.tapAt({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })} style={{ width, height }}>
        <Animated.Image
          source={{ uri }}
          resizeMode="contain"
          onLoad={(e) => {
            const src = e.nativeEvent.source;
            if (src) zoom.setImage({ width: src.width, height: src.height });
          }}
          style={{ width, height, transform: [{ translateX: zoom.x }, { translateY: zoom.y }, { scale: zoom.scale }] }}
        />
      </Pressable>
    </View>
  );
}

/** Расмларни бутун экранда кўриш: ёнга суриб варақлаш, катталаштириш. «Орқага» ёки ✕ ёпади. */
export function PhotoViewer({ photos, index, onClose }: { photos: string[]; index: number; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  /** Ойнанинг ҳақиқий ўлчами: телефон тугмалари ва тепа чизиқ остини ҳам ўз ичига олади. */
  const [size, setSize] = useState<Size | null>(null);
  const { width, height } = size ?? win;
  const [page, setPage] = useState(index);
  const [zoomed, setZoomed] = useState(false);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View
        style={{ flex: 1, backgroundColor: "#000" }}
        onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        {size && <FlatList
          data={photos}
          keyExtractor={(p) => p}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          initialScrollIndex={page}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.x / width);
            if (next !== page) tap();
            setPage(next);
          }}
          renderItem={({ item }) => <ZoomableImage uri={item} width={width} height={height} onZoomChange={setZoomed} />}
        />}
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
