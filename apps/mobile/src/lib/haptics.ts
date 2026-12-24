import { Platform, Vibration } from "react-native";
import { kv, onActionResult } from "./api";

/*
 * Енгил титраш. Ҳамма тугма (components/Pressable.tsx) ва саҳифа алмашиши қисқа «чертади», иш битса икки марта,
 * хато бўлса уч марта титрайди. Профилда ўчириб қўйиш мумкин (телефонда эслаб қолинади).
 * Фақат React Native'нинг ўзидаги Vibration ишлатилади: у ўрнатилган иловада бор, янги APK керак эмас.
 */
const KEY = "obmen_haptics";
let enabled = true;
void kv.get(KEY).then((v) => {
  enabled = v !== "0";
});

export function hapticsEnabled(): boolean {
  return enabled;
}

export function setHapticsEnabled(on: boolean) {
  enabled = on;
  void kv.set(KEY, on ? "1" : "0");
  if (on) tap();
}

let quietUntil = 0;
/** iOS'да Vibration узунлигини билмайди (узоқ титрайди), шунинг учун у ерда ишлатилмайди. */
function buzz(pattern: number | number[], quiet: number) {
  if (!enabled || Platform.OS === "ios") return;
  quietUntil = Date.now() + quiet;
  Vibration.vibrate(pattern);
}

/** Енгил «чертиш»: босиш, бўлим ёки саҳифа алмашиши. Битта ишда икки марта титрамайди. */
export function tap() {
  if (Date.now() >= quietUntil) buzz(18, 150);
}

/** Иш бажарилди (таклиф юборилди, эълон жойланди) ёки хато чиқди. */
export const success = () => buzz([0, 22, 90, 40], 700);
export const failure = () => buzz([0, 45, 70, 45, 70, 45], 700);

onActionResult((ok) => (ok ? success() : failure()));
