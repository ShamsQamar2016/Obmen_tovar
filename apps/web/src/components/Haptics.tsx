"use client";

import { useEffect, useState } from "react";
import { haptic, hapticsOn, hapticsSupported, setHaptics } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";

const TARGETS = "a[href],button,summary,[role=tab],[role=button],[role=option],input[type=checkbox],input[type=radio],select";

/** Бутун сайт учун битта тингловчи: босиладиган нарса босилса, енгил титрайди. data-haptic="off" бўлса, жим. */
export function Haptics() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // detail 0: клавиатура ёки кодда чақирилган босиш.
      if (!e.isTrusted || !e.detail) return;
      const el = (e.target as Element | null)?.closest?.(TARGETS);
      if (!el || el.closest("[data-haptic=off]") || (el as HTMLButtonElement).disabled) return;
      haptic.tap();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

/** Профилдаги ўчириб-ёқиш. Титрай олмайдиган қурилмада кўринмайди. */
export function HapticsSwitch() {
  const { t } = useI18n();
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (hapticsSupported()) setOn(hapticsOn());
  }, []);
  if (on === null) return null;
  return (
    <label className="card mt-4 flex items-center gap-3 p-4 font-medium">
      <input
        type="checkbox"
        data-haptic="off"
        className="h-5 w-5 accent-brand"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          setHaptics(e.target.checked);
        }}
      />
      {t("profile.haptics")}
    </label>
  );
}
