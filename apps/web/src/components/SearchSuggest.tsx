"use client";

import { THUMB, regionLabel, thumb, type TKey } from "@obmen/shared";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Art } from "@/components/Art";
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
      <mark className="bg-transparent font-bold text-ink">{text.slice(at, at + needle.length)}</mark>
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
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-brand sm:block" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m20 20-4.6-4.6" />
      </svg>
      <input
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        className="h-12 w-full rounded-[18px] bg-ground pl-4 pr-9 sm:pl-11 text-base outline-none ring-1 ring-inset ring-transparent transition placeholder:text-stone-500 focus:bg-white focus:ring-2 focus:ring-brand"
        placeholder={t("search.placeholder")}
        aria-label={t("search.placeholder")}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          // Майдон тозаланса — қидирув ҳам бекор бўлади.
          if (!e.target.value.trim()) onSubmit("");
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          // Enter қидиради: таклифлар ҳали келмаган бўлса ҳам, кейин очилиб натижани тўсмасин.
          if (e.key === "Enter" && !(show && active >= 0)) return setOpen(false);
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % options.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? options.length - 1 : a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            choose(options[active]);
          } else if (e.key === "Escape") {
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
                  <Art id={o.id} className="h-10 w-10 shrink-0 rounded-xl" />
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
                    <img src={thumb(it.photo, THUMB.small)} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-stone-100 object-cover" />
                  ) : (
                    <Art id={it.category} className="h-10 w-10 shrink-0 rounded-xl" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-stone-700">
                      <Highlight text={it.title} q={q} />
                    </span>
                    <span className="block truncate text-xs text-stone-400">{regionLabel(it.city, lang)}</span>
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
                {t("search.all", { q })}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
