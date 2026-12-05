"use client";

import { categoryIcon, regionLabel, type TKey } from "@obmen/shared";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { api, type Suggestions } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/** Номдаги ёзилган қисмни қалин қилади (бошида ёки сўз бошида бўлса). */
function Highlight({ text, q }: { text: string; q: string }) {
  const low = text.toLowerCase();
  const needle = q.trim().toLowerCase();
  let at = low.startsWith(needle) ? 0 : low.indexOf(` ${needle}`);
  if (at > 0) at += 1;
  if (!needle || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-bold text-stone-900">{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

type Option = { kind: "item"; id: string } | { kind: "category"; id: string } | { kind: "all" };

/**
 * Қидирув майдони: ҳарф ёзилгани сари остида мос эълонлар ва тоифалар чиқади («т» → «те» → «теле» торайиб боради).
 * Клавиатура: ↑/↓ — танлаш, Enter — очиш, Esc — ёпиш.
 */
export function SearchSuggest({
  value,
  onChange,
  onSubmit,
  onPickCategory,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  onPickCategory: (id: string) => void;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const listId = useId();
  const [data, setData] = useState<Suggestions | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const q = value.trim();

  // Ёзиш тўхтагач 150 мс ўтиб сўраймиз; эски сўров бекор қилинади.
  useEffect(() => {
    if (!q) {
      setData(null);
      return;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      api
        .suggest(q, ctl.signal)
        .then((d) => {
          setData(d);
          setActive(-1);
        })
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);

  // Ташқарига босилса ёпилади.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const options: Option[] = data
    ? [
        ...data.categories.map((id) => ({ kind: "category" as const, id })),
        ...data.items.map((i) => ({ kind: "item" as const, id: i.id })),
        { kind: "all" as const },
      ]
    : [];
  const show = open && !!q && !!data;

  function choose(o: Option) {
    setOpen(false);
    if (o.kind === "item") router.push(`/items/${o.id}`);
    else if (o.kind === "category") {
      onChange("");
      onSubmit("");
      onPickCategory(o.id);
    } else onSubmit(q);
  }

  return (
    <div ref={box} className={`relative min-w-0 flex-1 ${className}`}>
      <input
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        className="w-full rounded-xl px-3.5 py-2.5 pr-9 outline-none placeholder:text-stone-400 focus:bg-stone-50"
        placeholder={t("home.searchPlaceholder")}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          // Майдон тозаланса — қидирув ҳам бекор бўлади.
          if (!e.target.value.trim()) onSubmit("");
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % options.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? options.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(options[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "Enter") {
            setOpen(false);
          }
        }}
      />
      {value && (
        <button
          type="button"
          aria-label={t("search.clear")}
          onClick={() => {
            onChange("");
            onSubmit("");
            setData(null);
          }}
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          ×
        </button>
      )}
      {show && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl bg-white py-1.5 shadow-xl shadow-stone-900/10 ring-1 ring-stone-200"
        >
          {options.map((o, idx) => {
            const isActive = idx === active;
            const base = `flex w-full cursor-pointer items-center gap-3 px-3.5 py-2 text-left ${isActive ? "bg-emerald-50" : "hover:bg-stone-50"}`;
            if (o.kind === "category") {
              return (
                <li key={`c-${o.id}`} id={`${listId}-${idx}`} role="option" aria-selected={isActive} className={base} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xl">{categoryIcon(o.id)}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    <Highlight text={t(`cat.${o.id}` as TKey)} q={q} />
                  </span>
                  <span className="shrink-0 text-xs text-stone-400">{t("search.category")}</span>
                </li>
              );
            }
            if (o.kind === "item") {
              const it = data!.items.find((i) => i.id === o.id)!;
              return (
                <li key={`i-${o.id}`} id={`${listId}-${idx}`} role="option" aria-selected={isActive} className={base} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}>
                  {it.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.photo} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-stone-100 object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xl">{categoryIcon(it.category)}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-stone-700">
                      <Highlight text={it.title} q={q} />
                    </span>
                    <span className="block truncate text-xs text-stone-400">📍 {regionLabel(it.city, lang)}</span>
                  </span>
                </li>
              );
            }
            return (
              <li
                key="all"
                id={`${listId}-${idx}`}
                role="option"
                aria-selected={isActive}
                className={`${base} border-t border-stone-100 text-sm font-semibold text-brand-dark`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
              >
                🔍 {t("search.all", { q })}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
