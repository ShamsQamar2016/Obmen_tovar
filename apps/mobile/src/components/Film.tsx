import { memo, useEffect, useMemo, useState } from "react";
import { Animated, Easing, Image, PixelRatio, StyleSheet, View, type ImageSourcePropType } from "react-native";
import film from "../../assets/film/hero.json";
import { useReducedMotion } from "../lib/motion";

/*
 * Бош экранда тўхтамай айланадиган фотоаппарат, скрепка, қулоқчин ва велосипед (сайтдаги видео билан бир хил).
 * Ўрнатилган иловада видео қисми йўқ, шунинг учун видео кадрлари варақларда келади (scripts/film-sheets.mjs) ва
 * шу ерда навбатма-навбат кўрсатилади. Хотирада бир пайтда уч варақ туради. Кадр алмашишини тизимнинг ўзи бажаради
 * (native driver), JS фақат варақларни олдиндан тайёрлаб туради; кечикса, охирги кадр кўриниб туради.
 */

const POSTER = require("../../assets/film/hero.webp") as ImageSourcePropType;
const SHEETS: ImageSourcePropType[] = [
  require("../../assets/film/hero-00.webp"),
  require("../../assets/film/hero-01.webp"),
  require("../../assets/film/hero-02.webp"),
  require("../../assets/film/hero-03.webp"),
  require("../../assets/film/hero-04.webp"),
  require("../../assets/film/hero-05.webp"),
  require("../../assets/film/hero-06.webp"),
  require("../../assets/film/hero-07.webp"),
  require("../../assets/film/hero-08.webp"),
  require("../../assets/film/hero-09.webp"),
  require("../../assets/film/hero-10.webp"),
  require("../../assets/film/hero-11.webp"),
  require("../../assets/film/hero-12.webp"),
  require("../../assets/film/hero-13.webp"),
  require("../../assets/film/hero-14.webp"),
  require("../../assets/film/hero-15.webp"),
  require("../../assets/film/hero-16.webp"),
  require("../../assets/film/hero-17.webp"),
  require("../../assets/film/hero-18.webp"),
  require("../../assets/film/hero-19.webp"),
];
const N = SHEETS.length;
const PER = film.cols * film.rows;
const STEP = film.ms / N;
/** Кадр чети шунча кесилади: варақда қўшни кадрларнинг ранги четида бир-бирига сал сингиган. */
const TRIM = 6;
/** Варақнинг шунча қисми ўтгач, ўтган варақ хотирадан чиқади ва кейингиси тайёрлана бошлайди. */
const TURN = 0.4;

export const FILM_RATIO = film.height / film.width;

export function Film({ width, active, label }: { width: number; active: boolean; label: string }) {
  const reduced = useReducedMotion();
  const w = PixelRatio.roundToNearestPixel(width);
  const h = PixelRatio.roundToNearestPixel(width * FILM_RATIO);
  const [clock] = useState(() => new Animated.Value(0));
  /** Ҳозирги варақ; -1 — тўхтаган, фақат тинч расм. */
  const [at, setAt] = useState(-1);
  const run = active && !reduced;

  useEffect(() => {
    if (!run) return;
    let timer: ReturnType<typeof setTimeout>;
    let start = 0;
    let dead = false;
    // Соат ҳар айланишда қайтадан бошланади: JS ва тизим соати бир-биридан узоқлашиб кетмайди.
    const lap = () => {
      if (dead) return;
      start = Date.now();
      clock.setValue(0);
      setAt(0);
      wait(0);
      Animated.timing(clock, { toValue: N, duration: film.ms, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && lap());
    };
    const wait = (k: number) => {
      clearTimeout(timer);
      const next = k + 1;
      timer = setTimeout(() => {
        if (dead) return;
        const now = Math.max(next, Math.floor((Date.now() - start) / STEP - TURN) + 1);
        if (now > N - 1) return setAt(N);
        setAt(now);
        wait(now);
      }, Math.max(0, start + (k + TURN) * STEP - Date.now()));
    };
    lap();
    return () => {
      dead = true;
      clearTimeout(timer);
      clock.stopAnimation();
      setAt(-1);
    };
  }, [clock, run]);

  // at = k: k-1 (ҳозир кўринаётган бўлиши мумкин), k ва k+1. Айланиш охирида навбатдагиси яна биринчи варақ.
  const from = Math.max(0, at - 1);
  const shown = at < 0 ? [] : [...new Set([from, from + 1, from + 2].map((k) => k % N))].sort((a, b) => a - b);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: w, height: h }}>
      <Image source={POSTER} fadeDuration={0} style={{ width: w, height: h }} />
      {shown.map((k) => (
        <Sheet key={k} k={k} scale={w / film.width} clock={clock} />
      ))}
    </View>
  );
}

const Sheet = memo(function Sheet({ k, scale, clock }: { k: number; scale: number; clock: Animated.Value }) {
  const w = film.w * scale;
  const h = film.h * scale;
  const trim = TRIM * scale;
  const move = useMemo(() => {
    const inputRange: number[] = [];
    const x: number[] = [];
    const y: number[] = [];
    for (let i = 0; i < PER; i++) {
      const t = k + i / PER;
      if (i) {
        inputRange.push(t - 1e-4);
        x.push(x[x.length - 1]);
        y.push(y[y.length - 1]);
      }
      inputRange.push(t);
      x.push(-(i % film.cols) * w - trim);
      y.push(-Math.floor(i / film.cols) * h - trim);
    }
    const track = (outputRange: number[]) => clock.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
    return {
      x: track(x),
      y: track(y),
      opacity: k ? clock.interpolate({ inputRange: [k - 1e-4, k], outputRange: [0, 1], extrapolate: "clamp" }) : 1,
    };
  }, [clock, h, k, trim, w]);
  const size = { width: w * film.cols, height: h * film.rows };
  return (
    <Animated.View style={[st.box, { left: film.x * scale + trim, top: film.y * scale + trim, width: w - trim * 2, height: h - trim * 2, opacity: move.opacity }]}>
      <Animated.View style={[size, { transform: [{ translateX: move.x }, { translateY: move.y }] }]}>
        <Image source={SHEETS[k]} fadeDuration={0} resizeMethod="scale" resizeMode="stretch" style={size} />
      </Animated.View>
    </Animated.View>
  );
});

const st = StyleSheet.create({ box: { position: "absolute", overflow: "hidden" } });
