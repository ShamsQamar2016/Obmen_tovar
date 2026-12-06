"use client";

import { REGIONS, regionLabel } from "@obmen/shared";
import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

/** Ҳудудлар номини қисқа ёзади: «Барча ҳудудлар», «Самарқанд», «Тошкент шаҳри +1». */
export function regionsSummary(value: string[], lang: Parameters<typeof regionLabel>[1], all: string): string {
  if (!value.length) return all;
  const first = regionLabel(value[0], lang);
  return value.length === 1 ? first : `${first} +${value.length - 1}`;
}

/**
 * Бир нечта ҳудудни танлаш (масалан, Тошкент шаҳри + Тошкент вилояти).
 * Ҳар бир белги дарҳол қўлланади; ҳеч бири танланмаса — барча ҳудудлар.
 */
export function RegionPicker({ value, onChange, className = "" }: { value: string[]; onChange: (v: string[]) => void; className?: string }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (r: string) => onChange(value.includes(r) ? value.filter((x) => x !== r) : REGIONS.filter((x) => x === r || value.includes(x)));

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t("profile.region")}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition ${
          value.length ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200" : "bg-stone-100 text-stone-700 hover:bg-stone-200/70"
        }`}
      >
        {/* «Барча ҳудудлар» матнида 📍 белгиси бор, шунинг учун белги фақат танланганда қўшилади. */}
        {value.length > 0 && <span>📍</span>}
        <span className="min-w-0 flex-1 truncate">{regionsSummary(value, lang, t("home.allRegions"))}</span>
        <span className={`text-xs text-stone-500 transition ${open ? "rotate-180" : ""}`}>▼</span>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-2 w-full min-w-[260px] rounded-2xl bg-white p-2 shadow-xl shadow-stone-900/10 ring-1 ring-stone-200"
        >
          <p className="px-2 pb-1.5 pt-1 text-xs text-stone-500">{t("home.regionsHint")}</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
            <input type="checkbox" className="h-4.5 w-4.5 accent-brand" checked={!value.length} onChange={() => onChange([])} />
            <span className="font-semibold">{t("home.allRegions")}</span>
          </label>
          <div className="my-1 border-t border-stone-100" />
          <div className="max-h-72 overflow-y-auto">
            {REGIONS.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
                <input type="checkbox" className="h-4.5 w-4.5 accent-brand" checked={value.includes(r)} onChange={() => toggle(r)} />
                <span>{regionLabel(r, lang)}</span>
              </label>
            ))}
          </div>
          <button type="button" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full justify-center">
            {t("home.regionsDone")}
          </button>
        </div>
      )}
    </div>
  );
}
