"use client";

import { REGIONS, districtName, districtOptions, isDistrictOf, regionLabel } from "@obmen/shared";
import { useEffect, useId, useRef, useState } from "react";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";

/** Ҳудудлар номини қисқа ёзади: «Барча ҳудудлар», «Самарқанд», «Тошкент шаҳри +1», «Юнусобод +2». */
export function regionsSummary(value: string[], lang: Parameters<typeof regionLabel>[1], all: string, districts: string[] = []): string {
  const parts = value.flatMap((r) => {
    const ds = districts.filter((d) => isDistrictOf(r, d));
    return ds.length ? ds.map((d) => districtName(r, d, lang)) : [regionLabel(r, lang)];
  });
  if (!parts.length) return all;
  return parts.length === 1 ? parts[0] : `${parts[0]} +${parts.length - 1}`;
}

/**
 * Бир нечта ҳудудни танлаш (масалан, Тошкент шаҳри + Тошкент вилояти).
 * Ҳар бир белги дарҳол қўлланади; ҳеч бири танланмаса — барча ҳудудлар.
 * districts берилса, белгиланган ҳудуд остида унинг туманлари чиқади (ҳеч бири белгиланмаса — бутун ҳудуд).
 */
export function RegionPicker({
  value,
  onChange,
  districts,
  className = "",
}: {
  value: string[];
  onChange: (v: string[], districts: string[]) => void;
  districts?: string[];
  className?: string;
}) {
  const ds = districts ?? [];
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

  const toggle = (r: string) =>
    value.includes(r)
      ? onChange(value.filter((x) => x !== r), ds.filter((d) => !isDistrictOf(r, d)))
      : onChange(REGIONS.filter((x) => x === r || value.includes(x)), ds);
  const toggleD = (id: string) => onChange(value, ds.includes(id) ? ds.filter((x) => x !== id) : [...ds, id]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t("profile.region")}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-12 w-full items-center gap-2 rounded-xl px-3.5 text-left text-[15px] font-medium outline-none transition ${
          value.length ? "bg-pad text-ink ring-2 ring-inset ring-brand" : "bg-ground text-ink hover:bg-pad"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
          <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        <span className="min-w-0 flex-1 truncate">{regionsSummary(value, lang, plain(t("home.allRegions")), ds)}</span>
        <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-stone-500 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9.5 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-2 w-full min-w-[260px] rounded-2xl bg-white p-2 shadow-xl shadow-stone-900/10 ring-1 ring-stone-200"
        >
          <p className="px-2 pb-1.5 pt-1 text-xs text-stone-500">{t("home.regionsHint")}</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
            <input type="checkbox" className="h-4.5 w-4.5 accent-brand" checked={!value.length} onChange={() => onChange([], [])} />
            <span className="font-semibold">{plain(t("home.allRegions"))}</span>
          </label>
          <div className="my-1 border-t border-stone-100" />
          <div className="max-h-72 overflow-y-auto">
            {REGIONS.map((r) => {
              const on = value.includes(r);
              const opts = districts && on ? districtOptions(r, lang) : [];
              const anyD = opts.some((d) => ds.includes(d.id));
              return (
                <div key={r}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
                    <input type="checkbox" className="h-4.5 w-4.5 accent-brand" checked={on} onChange={() => toggle(r)} />
                    <span className={opts.length ? "font-semibold" : ""}>{regionLabel(r, lang)}</span>
                  </label>
                  {opts.length > 0 && (
                    <div className="mb-1 ml-4 border-l-2 border-emerald-100 pl-2">
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-stone-50">
                        <input type="checkbox" className="h-4 w-4 accent-brand" checked={!anyD} onChange={() => onChange(value, ds.filter((d) => !isDistrictOf(r, d)))} />
                        <span className="font-medium">{t("home.allDistricts")}</span>
                      </label>
                      {opts.map((d) => (
                        <label key={d.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-stone-50">
                          <input type="checkbox" className="h-4 w-4 accent-brand" checked={ds.includes(d.id)} onChange={() => toggleD(d.id)} />
                          <span>{d.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full justify-center">
            {t("home.regionsDone")}
          </button>
        </div>
      )}
    </div>
  );
}
