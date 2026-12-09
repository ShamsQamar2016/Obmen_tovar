import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import { api } from "./api";
import { useI18n } from "./i18n";

/** «Кейинроқ» босилгач, ойна шунча вақт чиқмайди. */
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
/** Сервердан қайта сўрашлар орасидаги энг кам вақт. */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const SNOOZE_KEY = "apkUpdateSnooze";

/** Телефонга ўрнатилган APK версияси (масалан, "0.6.1"). OTA янгиланишлар уни ўзгартирмайди. */
export function installedVersion(): string | null {
  return Updates.runtimeVersion || Constants.expoConfig?.version || null;
}

/** a > b бўлса мусбат, тенг бўлса 0, кичик бўлса манфий. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/**
 * Янги APK чиққан бўлса, «Янги версия чиқди — Янгилаш» ойнасини кўрсатади.
 * «Янгилаш» APK'ни браузерда юклаб олади; фойдаланувчи уни очиб «Ўрнатиш»ни босади.
 * Илова очилганда ва фондан қайтганда текширилади (6 соатда бир мартадан кўп эмас).
 */
export function useApkUpdatePrompt() {
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    if (__DEV__ || Platform.OS !== "android") return;
    let lastCheck = 0;
    let showing = false;

    async function check() {
      if (showing || Date.now() - lastCheck < CHECK_EVERY_MS) return;
      lastCheck = Date.now();
      try {
        const current = installedVersion();
        const { version, apkUrl } = await api.appLatest();
        if (!current || !version || compareVersions(version, current) <= 0) return;
        const snooze = await SecureStore.getItemAsync(SNOOZE_KEY).catch(() => null);
        const [snoozedVersion, at] = (snooze ?? "").split("|");
        if (snoozedVersion === version && Date.now() - Number(at) < SNOOZE_MS) return;

        showing = true;
        const t = tRef.current;
        const later = () => {
          showing = false;
          void SecureStore.setItemAsync(SNOOZE_KEY, `${version}|${Date.now()}`).catch(() => {});
        };
        Alert.alert(
          t("update.title"),
          t("update.text", { version, current }),
          [
            { text: t("update.later"), style: "cancel", onPress: later },
            {
              text: t("update.now"),
              onPress: () => {
                showing = false;
                void Linking.openURL(apkUrl);
              },
            },
          ],
          { cancelable: true, onDismiss: later },
        );
      } catch {
        // Интернет йўқ — кейинги сафар текширамиз.
        lastCheck = 0;
      }
    }

    // Илова тўлиқ очилиб олсин (ёш тасдиғи ва ҳ.к.), кейин текширамиз.
    const timer = setTimeout(() => void check(), 4000);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") void check();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
}
