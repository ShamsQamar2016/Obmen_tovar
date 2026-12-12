import { Platform, Vibration } from "react-native";
import { kv } from "./api";

/** Тугма босилганда қисқа титраш. Профилда ўчириб қўйиш мумкин (телефонда эслаб қолинади). */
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

/** Енгил «чертиш». iOS'да Vibration узунлигини билмайди (узоқ титрайди), шунинг учун фақат Android. */
export function tap() {
  if (enabled && Platform.OS === "android") Vibration.vibrate(12);
}
