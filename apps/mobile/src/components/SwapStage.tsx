import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Animated, Easing, Image, PixelRatio, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType } from "react-native";
import spins from "../../assets/art/spins.json";
import turns from "../../assets/art/turns.json";
import { useReducedMotion } from "../lib/motion";
import { Pressable } from "./Pressable";

/*
 * Бош экрандаги 3D алмашув. Сайтда у жонли чизилади; иловада эса худди шу саҳнанинг олдиндан чизилган
 * кадрлари (apps/web/scripts/render-turns.mjs) кўрсатилади: телефонга янги қисм керак эмас, эски телефонда ҳам равон.
 * Тинч турганда ҳар буюм ўз ўқида секин айланади (scripts/render-spins.mjs кадрлари).
 * Супа суриб ҳам айлантирилади. Кадр алмашишини тизимнинг ўзи бажаради (native driver), JS банд бўлса ҳам тўхтамайди.
 */

/** Тўхтаб турганда кўринадиган аниқ расмлар: 0 — скрепка, 7 — уй. */
const STILLS: ImageSourcePropType[] = [
  require("../../assets/art/stage-0.webp"),
  require("../../assets/art/stage-1.webp"),
  require("../../assets/art/stage-2.webp"),
  require("../../assets/art/stage-3.webp"),
  require("../../assets/art/stage-4.webp"),
  require("../../assets/art/stage-5.webp"),
  require("../../assets/art/stage-6.webp"),
  require("../../assets/art/stage-7.webp"),
];
/** Ҳар алмашув — икки варақ, ҳар бирида 4x4 кадр. */
const SHEETS: [ImageSourcePropType, ImageSourcePropType][] = [
  [require("../../assets/art/turn-0-0.webp"), require("../../assets/art/turn-0-1.webp")],
  [require("../../assets/art/turn-1-0.webp"), require("../../assets/art/turn-1-1.webp")],
  [require("../../assets/art/turn-2-0.webp"), require("../../assets/art/turn-2-1.webp")],
  [require("../../assets/art/turn-3-0.webp"), require("../../assets/art/turn-3-1.webp")],
  [require("../../assets/art/turn-4-0.webp"), require("../../assets/art/turn-4-1.webp")],
  [require("../../assets/art/turn-5-0.webp"), require("../../assets/art/turn-5-1.webp")],
  [require("../../assets/art/turn-6-0.webp"), require("../../assets/art/turn-6-1.webp")],
];
export const LAST_STEP = STILLS.length - 1;
/** Буюмларсиз супа ва унинг устида айланадиган буюмлар: 0 — скрепка, 1…7 — ўнгда чизилган, 8 — уй ўртада. */
const EMPTY = require("../../assets/art/stage-empty.webp") as ImageSourcePropType;
const EMPTY_LAST = require("../../assets/art/stage-last.webp") as ImageSourcePropType;
const SPINS: ImageSourcePropType[] = [
  require("../../assets/art/spin-0.webp"),
  require("../../assets/art/spin-1.webp"),
  require("../../assets/art/spin-2.webp"),
  require("../../assets/art/spin-3.webp"),
  require("../../assets/art/spin-4.webp"),
  require("../../assets/art/spin-5.webp"),
  require("../../assets/art/spin-6.webp"),
  require("../../assets/art/spin-7.webp"),
  require("../../assets/art/spin-8.webp"),
];
/** Бир тўлиқ айланиш вақти (сайтдагидек). */
const SPIN_MS = 11000;
/**
 * Ўнгда чизилган буюмни чапда кўрсатиш: иккала доира орасидаги масофа (кадр нуқтасида) ва
 * камера чапдаги буюмга бошқа томондан қарагани учун неча кадр фарқи борлиги.
 */
const LEFT_SHIFT = 318;
const LEFT_FRAMES = 3;
/** Супа тўлиқ ярим айланган кадр: шундан кейин янги буюм тушади. */
const TURN_FRAMES = 21;
const FIRST = 3000;
const EVERY = 4500;

export interface SwapStageApi {
  next: () => void;
}

/** Погонама-погона ўзгарадиган қиймат: ҳар кадр ўз вақтида дарров алмашади, орасида силжимайди. */
function steps(p: Animated.Value, at: number[], values: number[], gap = 0.01) {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  values.forEach((v, i) => {
    if (i) {
      inputRange.push(at[i] - gap);
      outputRange.push(values[i - 1]);
    }
    inputRange.push(at[i]);
    outputRange.push(v);
  });
  return p.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
}

export function SwapStage({
  width,
  active,
  alt,
  turn,
  onStep,
  onBusy,
  ref,
}: {
  width: number;
  /** Экранда кўриниб турибдими: кўринмаса ўзи айланмайди ва кадрлар хотирадан чиқарилади. */
  active: boolean;
  alt: string;
  /** Алмашув вақти (мс): 0 — тинч. Тугмадаги белги ҳам шу билан айланади. */
  turn: Animated.Value;
  onStep: (step: number) => void;
  onBusy: (busy: boolean) => void;
  ref?: Ref<SwapStageApi>;
}) {
  const reduced = useReducedMotion();
  const w = PixelRatio.roundToNearestPixel(width);
  const h = PixelRatio.roundToNearestPixel((width * turns.height) / turns.width);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(-1);
  const touched = useRef(false);
  const busy = useRef(false);
  const [playing, setPlaying] = useState(false);
  const queued = useRef(false);
  const label = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Секин айланиш: 0…1 — бир тўлиқ айланиш; show — айланадиган буюмлар тайёр расм ўрнига чиққани. */
  const [spin] = useState(() => new Animated.Value(0));
  const [show] = useState(() => new Animated.Value(0));
  const [spinReady, setSpinReady] = useState(-1);
  const spinning = useRef(false);
  const [again, setAgain] = useState(0);
  const times = turns.times[Math.min(step, LAST_STEP - 1)];
  const end = times[times.length - 1];

  // Янги тинч расм экранга чиққач, кадрлар яширинади.
  useEffect(() => {
    turn.setValue(0);
    busy.current = false;
    onBusy(false);
  }, [step, turn, onBusy]);
  useEffect(
    () => () => {
      if (label.current) clearTimeout(label.current);
      turn.stopAnimation();
      spin.stopAnimation();
      show.stopAnimation();
    },
    [show, spin, turn],
  );

  const spinsOn = !reduced && active;
  // Буюмлар кадрлари очилгач секин айланиш бошланади, экрандан чиқса ёки алмашув бошланса тўхтайди.
  useEffect(() => {
    if (!spinsOn || spinReady !== step || playing) return;
    spin.setValue(0);
    show.setValue(0);
    spinning.current = true;
    Animated.timing(show, { toValue: 1, duration: 220, easing: Easing.linear, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: SPIN_MS, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => {
      loop.stop();
      spinning.current = false;
    };
  }, [again, playing, show, spin, spinReady, spinsOn, step]);

  /**
   * Алмашувдан олдин буюмларни олди билан тўғрилайди: айланишни тезда охирига етказади.
   * Бармоқ билан сурилганда (quick) кутиб турилмайди, тайёр расмга дарров ўтилади.
   */
  const settle = useCallback(
    (quick: boolean, then?: () => void) => {
      if (!spinning.current) return then?.();
      spinning.current = false;
      spin.stopAnimation((v) => {
        const left = quick ? 0 : 380 * (1 - v);
        Animated.parallel([
          Animated.timing(spin, { toValue: quick ? v : 1, duration: left + 140, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(show, { toValue: 0, delay: left, duration: 140, easing: Easing.linear, useNativeDriver: true }),
        ]).start(() => then?.());
      });
    },
    [show, spin],
  );

  /** from (мс) дан охиригача айлантиради. */
  const run = useCallback(
    (from: number) => {
      busy.current = true;
      setPlaying(true);
      onBusy(true);
      const half = times[TURN_FRAMES - 1];
      if (label.current) clearTimeout(label.current);
      label.current = setTimeout(() => onStep(step + 1), Math.max(0, half - from));
      Animated.timing(turn, { toValue: end, duration: Math.max(1, end - from), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return;
        setPlaying(false);
        setStep(step + 1);
      });
    },
    [end, onBusy, onStep, step, times, turn],
  );

  const go = useCallback(() => {
    if (busy.current) return;
    if (step >= LAST_STEP) {
      onStep(0);
      setStep(0);
    } else if (reduced) {
      onStep(step + 1);
      setStep(step + 1);
    } else if (ready === step) {
      busy.current = true;
      settle(false, () => run(0));
    }
    else if (!queued.current) queued.current = true; // кадрлар ҳали очилмоқда: тайёр бўлиши билан айланади
    else {
      // Кадрлар очилмаяпти (масалан, хотира етмади): кейинги тайёр расмга ўтамиз.
      queued.current = false;
      onStep(step + 1);
      setStep(step + 1);
    }
  }, [onStep, ready, reduced, run, settle, step]);

  const next = useCallback(() => {
    touched.current = true;
    go();
  }, [go]);
  useImperativeHandle(ref, () => ({ next }), [next]);

  useEffect(() => {
    if (ready === step && queued.current) {
      queued.current = false;
      busy.current = true;
      settle(false, () => run(0));
    }
  }, [ready, run, settle, step]);

  // Ўзи кўрсатади: скрепкадан уйгача бир марта, қўл тегилмагунча.
  useEffect(() => {
    if (!active || reduced || touched.current || step >= LAST_STEP) return;
    const timer = setTimeout(() => !touched.current && go(), step === 0 ? FIRST : EVERY);
    return () => clearTimeout(timer);
  }, [active, go, reduced, step]);

  /* Бармоқ билан суриш: супа бармоққа қараб айланади, ярмидан ўтса алмашув тугайди, ўтмаса қайтади. */
  const from = useRef({ x: 0, y: 0, t: 0, at: 0 });
  const canDrag = !reduced && ready === step && step < LAST_STEP;
  const goBack = () => Animated.timing(turn, { toValue: 0, duration: 240, useNativeDriver: true }).start(({ finished }) => finished && setAgain((n) => n + 1));
  const drag = {
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      from.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, t: e.nativeEvent.timestamp, at: 0 };
      return false;
    },
    onMoveShouldSetResponderCapture: (e: GestureResponderEvent) => {
      const dx = Math.abs(e.nativeEvent.pageX - from.current.x);
      return canDrag && !busy.current && dx > 8 && dx > Math.abs(e.nativeEvent.pageY - from.current.y) * 1.4;
    },
    onResponderGrant: () => {
      touched.current = true;
      settle(true);
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const f = Math.min(0.999, Math.abs(e.nativeEvent.pageX - from.current.x) / (w * 0.75)) * (TURN_FRAMES - 1);
      const i = Math.floor(f);
      from.current.at = times[i] + (times[i + 1] - times[i]) * (f - i);
      turn.setValue(from.current.at);
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const dx = Math.abs(e.nativeEvent.pageX - from.current.x);
      const speed = dx / Math.max(1, e.nativeEvent.timestamp - from.current.t);
      if (dx > w * 0.3 || speed > 0.6) run(from.current.at);
      else goBack();
    },
    onResponderTerminate: goBack,
    onResponderTerminationRequest: () => false,
  };

  const anim = useMemo(() => {
    const per = turns.perSheet;
    const sheet = (k: number) => {
      const own = times.slice(k * per, (k + 1) * per);
      return {
        x: steps(turn, own, own.map((_, i) => -(i % turns.cols) * w)),
        y: steps(turn, own, own.map((_, i) => -Math.floor(i / turns.cols) * h)),
      };
    };
    return {
      still: steps(turn, [0, times[0]], [1, 0]),
      // Айланадиган буюмлар аввал устидан чиқади, кейин остидаги тайёр расм кетади: орада бўш қолмайди.
      over: show.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
      under: show.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
      sheets: [
        { ...sheet(0), opacity: steps(turn, [0, times[0], times[per]], [0, 1, 0]) },
        { ...sheet(1), opacity: steps(turn, [0, times[per]], [0, 1]) },
      ],
    };
  }, [h, show, times, turn, w]);

  const showSheets = !reduced && step < LAST_STEP && (active || playing);

  return (
    <View {...drag} style={{ width: w, height: h }}>
      <Pressable onPress={next} accessibilityRole="image" accessibilityLabel={alt} style={StyleSheet.absoluteFill}>
        {/* Кейинги тинч расм олдиндан юклаб қўйилади: алмашганда милтилламайди. */}
        {[step, step + 1].map(
          (i) =>
            i <= LAST_STEP && (
              <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: i === step ? anim.still : 0 }]}>
                <Animated.View style={{ opacity: i === step ? anim.under : 1 }}>
                  <Image source={STILLS[i]} fadeDuration={0} style={{ width: w, height: h }} />
                </Animated.View>
              </Animated.View>
            ),
        )}
        {spinsOn && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim.still }]}>
            <Animated.View style={{ width: w, height: h, opacity: anim.over }}>
              <Spins step={step} w={w} h={h} spin={spin} onReady={setSpinReady} />
            </Animated.View>
          </Animated.View>
        )}
        {showSheets && <Sheets key={step} step={step} w={w} h={h} anim={anim.sheets} onReady={setReady} />}
      </Pressable>
    </View>
  );
}

/** Буюмсиз супа ва унинг устида секин айланаётган буюмлар. */
function Spins({ step, w, h, spin, onReady }: { step: number; w: number; h: number; spin: Animated.Value; onReady: (step: number) => void }) {
  const last = step === LAST_STEP;
  // Ҳар буюмнинг ўз калити бор: ўнгдан чапга ўтганда кадрлари қайта очилмайди.
  const items = last ? [SPINS.length - 1] : [step, step + 1];
  const loaded = useRef(new Set<number>());
  const check = () => items.every((i) => loaded.current.has(i)) && onReady(step);
  const latest = useRef(check);
  useEffect(() => {
    for (const i of loaded.current) if (!items.includes(i)) loaded.current.delete(i);
    latest.current = check;
    check();
  });
  useEffect(() => () => onReady(-1), [onReady]);
  const load = useCallback((i: number) => {
    loaded.current.add(i);
    latest.current();
  }, []);
  return (
    <>
      <Image source={last ? EMPTY_LAST : EMPTY} fadeDuration={0} style={{ width: w, height: h }} />
      {items.map((i) => (
        <Spinner key={i} item={i} mine={i === step && i > 0} k={w / spins.width} spin={spin} onLoad={load} />
      ))}
    </>
  );
}

/** Битта буюм: икки қават кадр навбатма-навбат бир-бирига сингиб ўтади, шунда секин айланиш сакрамайди. */
const Spinner = memo(function Spinner({ item, mine, k, spin, onLoad }: { item: number; mine: boolean; k: number; spin: Animated.Value; onLoad: (item: number) => void }) {
  const cell = spins.cells[item];
  const n = spins.frames;
  const size = { width: cell.w * k, height: cell.h * k };
  const sheet = { width: size.width * cell.cols, height: size.height * Math.ceil(n / cell.cols) };
  const layers = useMemo(() => {
    const at = Array.from({ length: n }, (_, i) => i / n);
    const cw = cell.w * k;
    const ch = cell.h * k;
    const frame = (i: number) => (i + (mine ? n - LEFT_FRAMES : 0)) % n;
    const track = (add: number) => ({
      x: steps(spin, at, at.map((_, i) => -(frame(i + add) % cell.cols) * cw), 1e-5),
      y: steps(spin, at, at.map((_, i) => -Math.floor(frame(i + add) / cell.cols) * ch), 1e-5),
    });
    // Навбатдаги кадр аввал устидан чиқади, кейин эскиси кетади: буюм ҳеч қачон шаффоф бўлиб қолмайди.
    const fade = (values: number[]) => {
      const inputRange: number[] = [];
      const outputRange: number[] = [];
      for (let i = 0; i < n; i++) {
        inputRange.push(i / n, (i + 0.5) / n, (i + 1) / n - 1e-5);
        outputRange.push(...values);
      }
      return spin.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
    };
    return [
      { ...track(0), opacity: fade([1, 1, 0]) },
      { ...track(1), opacity: fade([0, 1, 1]) },
    ];
  }, [cell, k, mine, n, spin]);
  return layers.map((l, i) => (
    <Animated.View
      key={i}
      style={[size, { position: "absolute", left: (cell.x - (mine ? LEFT_SHIFT : 0)) * k, top: cell.y * k, overflow: "hidden", opacity: l.opacity }]}
    >
      <Animated.View style={[sheet, { transform: [{ translateX: l.x }, { translateY: l.y }] }]}>
        <Image source={SPINS[item]} fadeDuration={0} resizeMethod="scale" resizeMode="stretch" onLoad={i ? () => onLoad(item) : undefined} style={sheet} />
      </Animated.View>
    </Animated.View>
  ));
});

type Track = Animated.AnimatedInterpolation<number>;

/** Битта алмашувнинг икки варақ кадри. Иккаласи очилгач хабар беради: шунгача айланиш бошланмайди. */
function Sheets({ step, w, h, anim, onReady }: { step: number; w: number; h: number; anim: { x: Track; y: Track; opacity: Track }[]; onReady: (step: number) => void }) {
  const loaded = useRef(new Set<number>());
  useEffect(() => () => onReady(-1), [onReady]);
  const size = { width: w * turns.cols, height: (h * turns.perSheet) / turns.cols };
  return SHEETS[step].map((src, k) => (
    <Animated.View key={k} style={[StyleSheet.absoluteFill, { overflow: "hidden", opacity: anim[k].opacity }]}>
      <Animated.View style={[size, { transform: [{ translateX: anim[k].x }, { translateY: anim[k].y }] }]}>
        <Image
          source={src}
          fadeDuration={0}
          resizeMethod="scale"
          onLoad={() => {
            loaded.current.add(k);
            if (loaded.current.size === 2) onReady(step);
          }}
          style={size}
        />
      </Animated.View>
    </Animated.View>
  ));
}

const BITS = Array.from({ length: 26 }, (_, i) => ({
  dx: Math.cos(i * 2.4) * (60 + ((i * 37) % 90)),
  up: 90 + ((i * 53) % 110),
  spin: `${(i % 2 ? 1 : -1) * (300 + ((i * 71) % 500))}deg`,
  color: ["#ffcf12", "#ffffff", "#e8261d", "#1c5bff", "#7bea6f"][i % 5],
}));

/** Уйга етганда бир марта сочиладиган рангли қоғозлар. */
export function Confetti({ width, height }: { width: number; height: number }) {
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(p, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: true }).start();
  }, [p]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      {BITS.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: width / 2,
            top: height * 0.55,
            width: 7,
            height: 11,
            backgroundColor: b.color,
            opacity: p.interpolate({ inputRange: [0, 0.04, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: p.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, b.dx * 0.8, b.dx * 1.15] }) },
              { translateY: p.interpolate({ inputRange: [0, 0.12, 0.25, 0.4, 0.7, 1], outputRange: [0, -b.up * 0.75, -b.up, -b.up * 0.8, 10, 130] }) },
              { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ["0deg", b.spin] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
