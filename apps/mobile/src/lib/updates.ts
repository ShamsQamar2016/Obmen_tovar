import * as Updates from "expo-updates";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

/** Орқа фонда шунча вақт турган илова қайтиб очилганда янгиланиш дарҳол қўлланади. */
const RESUME_APPLY_MS = 30 * 60 * 1000;
/** Қайта текширишлар орасидаги энг кам вақт. */
const CHECK_EVERY_MS = 10 * 60 * 1000;

/**
 * Янгиланиш (OTA) топилса, юклаб олади ва иловани ўзи қайта юклайди:
 * — илова очилганда дарҳол;
 * — илова узоқ вақт фонда турган бўлса, қайтиб очилганда.
 * Қисқа вақт фонда турган бўлса, янгиланиш кейинги очилишда ишга тушади (ёзаётган нарса йўқолмасин).
 * Қайта юклашдан олдин true қайтаради — экранда «янгиланмоқда» ёзуви кўринади.
 */
export function useAutoUpdate(): boolean {
  const [applying, setApplying] = useState(false);
  const state = useRef({ busy: false, lastCheck: 0, hiddenAt: 0 });

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const s = state.current;

    async function check(apply: boolean) {
      if (s.busy || Date.now() - s.lastCheck < CHECK_EVERY_MS) return;
      s.busy = true;
      s.lastCheck = Date.now();
      try {
        const r = await Updates.checkForUpdateAsync();
        if (!r.isAvailable) return;
        const f = await Updates.fetchUpdateAsync();
        if (f.isNew && apply) {
          setApplying(true);
          setTimeout(() => void Updates.reloadAsync().catch(() => setApplying(false)), 1500);
        }
      } catch {
        // Интернет йўқ ёки сервер жавоб бермади — кейинги сафар уриниб кўрамиз.
      } finally {
        s.busy = false;
      }
    }

    void check(true);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "background") s.hiddenAt = Date.now();
      if (st === "active") void check(s.hiddenAt > 0 && Date.now() - s.hiddenAt >= RESUME_APPLY_MS);
    });
    return () => sub.remove();
  }, []);

  return applying;
}
