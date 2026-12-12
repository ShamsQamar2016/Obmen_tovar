"use client";

import { LANGS, LANG_NAMES, type Lang } from "@obmen/shared";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { PRIVACY, TERMS } from "@/lib/legal";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTelegramChannel } from "@/lib/channel";
import { HeartIcon, useFavorites } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./ui";

export function LangSelect({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label className={`relative inline-flex items-center ${className}`} title={t("common.language")}>
      <span className="pointer-events-none absolute left-2 text-sm">🌐</span>
      <select
        aria-label={t("common.language")}
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="appearance-none rounded-lg border border-stone-200 bg-white py-1.5 pl-7 pr-2 text-sm font-medium text-stone-700 outline-none hover:bg-stone-50 focus:border-brand"
      >
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {LANG_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Header() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { ids: favIds } = useFavorites();
  const pathname = usePathname();
  const [badge, setBadge] = useState(0);
  // Сарлавҳа экранга маҳкамланган (fixed): iPhone Safari (iOS 26) фақат шундай элемент рангини тепадаги
  // панелга ёйиб беради; sticky бўлса, сарлавҳа устидаги жойдан саҳифа кўриниб ўтади.
  // Баландлигини ўлчаб, ўрнига шунча бўш жой қолдирамиз ва --header-h орқали бошқаларга ҳам берамиз.
  const ref = useRef<HTMLElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setHeight(el.offsetHeight);
      document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!user) return;
    const load = () => api.summary().then((s) => setBadge(s.incomingPending + s.activeTrades)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [user, pathname]);

  const links: NavLink[] = user
    ? [
        { href: "/", label: t("nav.home"), icon: "home" },
        { href: "/my", label: t("nav.myItems"), icon: "box" },
        { href: "/offers", label: t("nav.offers"), icon: "swap", count: badge },
        { href: `/users/${user.id}/chain`, label: t("nav.chain"), icon: "chain" },
        ...(user.isAdmin ? [{ href: "/admin", label: t("nav.admin"), icon: "shield" as const, iconOnly: true }] : []),
      ]
    : [];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  // Тўлиқ оқ (шаффоф эмас): iPhone Safari тепадаги панелни шу ранг билан тўлдиради.
  return (
    <>
    <div aria-hidden="true" style={height != null ? { height } : undefined} className={height == null ? "h-[65px]" : undefined} />
    <header ref={ref} className="fixed inset-x-0 top-0 z-20 border-b border-stone-200/70 bg-white pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-bold">
          <BrandMark size={32} />
          <span className="hidden whitespace-nowrap min-[400px]:inline">
            Almash<span className="text-brand">aman</span>
          </span>
        </Link>
        {user && (
          <nav className="mr-1 hidden items-center gap-0.5 rounded-2xl border border-stone-200/80 bg-stone-100/70 p-1 shadow-inner shadow-stone-200/50 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                title={l.label}
                aria-label={l.iconOnly ? l.label : undefined}
                className={`group relative flex items-center gap-2 whitespace-nowrap rounded-xl py-1.5 pl-1.5 text-sm font-semibold transition-all duration-200 ${l.iconOnly ? "pr-1.5" : "pr-3"} ${
                  isActive(l.href)
                    ? "bg-white text-stone-900 shadow-md shadow-emerald-900/10 ring-1 ring-stone-200/80"
                    : "text-stone-600 hover:bg-white/70 hover:text-stone-900"
                }`}
              >
                <NavIcon name={l.icon} active={isActive(l.href)} />
                {!l.iconOnly && l.label}
                <NavCount n={l.count} />
              </Link>
            ))}
          </nav>
        )}
        <LangSelect />
        <Link
          href="/favorites"
          title={t("fav.title")}
          aria-label={t("fav.title")}
          aria-current={pathname === "/favorites" ? "page" : undefined}
          className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition hover:bg-stone-100 ${pathname === "/favorites" ? "text-rose-500" : "text-stone-700"}`}
        >
          <HeartIcon filled={pathname === "/favorites"} className="h-6 w-6" />
          <NavCount n={favIds.size} floating />
        </Link>
        {user ? (
          <>
            <Link href="/items/new" className="btn-primary ml-1 whitespace-nowrap !px-3 !py-2 text-sm" title={t("nav.addItem")}>
              ＋ <span className="hidden sm:inline md:hidden xl:inline">{t("nav.addItem")}</span>
            </Link>
            <Link href="/profile" className="ml-1" title={t("nav.profile")}>
              <Avatar name={user.name} url={user.avatarUrl} size={36} />
            </Link>
          </>
        ) : (
          <Link href="/login" className="btn-primary text-sm">
            <span className="sm:hidden">{t("nav.loginShort")}</span>
            <span className="hidden sm:inline">{t("nav.login")}</span>
          </Link>
        )}
      </div>
      {user && (
        <nav className="flex gap-0.5 border-t border-stone-100 px-1.5 py-1.5 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              aria-label={l.iconOnly ? l.label : undefined}
              className={`relative flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-[11px] font-semibold tracking-tight transition ${l.iconOnly ? "w-11 shrink-0 justify-center" : "flex-1"} ${
                isActive(l.href) ? "bg-emerald-50 text-brand-dark" : "text-stone-500 active:bg-stone-100"
              }`}
            >
              <span className="relative">
                <NavIcon name={l.icon} active={isActive(l.href)} />
                <NavCount n={l.count} floating />
              </span>
              {!l.iconOnly && <span className="max-w-full truncate">{l.label}</span>}
            </Link>
          ))}
        </nav>
      )}
    </header>
    </>
  );
}

type IconName = "home" | "box" | "swap" | "chain" | "shield";
interface NavLink {
  href: string;
  label: string;
  icon: IconName;
  count?: number;
  /** Фақат белги (ёзув title'да): жой тежаш учун. */
  iconOnly?: boolean;
}

const ICON_PATHS: Record<IconName, string[]> = {
  // Уйча: бош саҳифа
  home: ["M3 10.5 12 3l9 7.5", "M5 9v11h5v-6h4v6h5V9"],
  // Қути: буюмларим
  box: ["M21 8 12 3 3 8v8l9 5 9-5V8Z", "m3 8 9 5 9-5", "M12 13v8", "m7.5 5.5 9 5"],
  // Икки томонлама стрелка: таклифлар (алмашув)
  swap: ["M7 4 3 8l4 4", "M3 8h13a4 4 0 0 1 4 4", "m17 20 4-4-4-4", "M21 16H8a4 4 0 0 1-4-4"],
  // Занжир
  chain: ["M9 15 15 9", "M11 6.5 13 4.5a4.2 4.2 0 0 1 6 6l-2 2", "M13 17.5l-2 2a4.2 4.2 0 0 1-6-6l2-2"],
  // Қалқон: админ
  shield: ["M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z", "m9 12 2 2 4-4"],
};

/** Йўналиш тугмаси белгиси: фаол бўлса — яшил градиентли «плитка». */
function NavIcon({ name, active }: { name: IconName; active: boolean }) {
  return (
    <span
      className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-200 ${
        active
          ? "bg-gradient-to-br from-emerald-400 to-brand text-white shadow-sm shadow-emerald-700/30"
          : "bg-white text-stone-500 ring-1 ring-stone-200 group-hover:text-brand group-hover:ring-emerald-200"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ICON_PATHS[name].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}

function NavCount({ n, floating = false }: { n?: number; floating?: boolean }) {
  if (!n) return null;
  return (
    <span
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-500 px-1.5 text-[11px] font-bold leading-none text-white shadow-sm shadow-rose-500/40 ring-2 ring-white ${
        floating ? "absolute -right-2.5 -top-2" : ""
      }`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Footer() {
  const { t, lang } = useI18n();
  const channel = useTelegramChannel();
  return (
    <footer className="mt-10 border-t border-stone-200/70">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:justify-between">
        <span className="flex items-center gap-2 font-semibold text-stone-700">
          <BrandMark size={24} /> <span>Almash<span className="text-brand">aman</span></span>
        </span>
        <span>{t("app.tagline")}</span>
        <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link
            href="/download"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-brand-dark"
          >
            <span className="text-2xl leading-none" aria-hidden>📱</span> {t("dl.navBig")}
          </Link>
          {channel && (
            <Link href="/news" className="font-medium text-sky-700 hover:text-sky-900 hover:underline">
              📢 {t("news.title")}
            </Link>
          )}
          <Link href="/contact" className="font-medium text-stone-700 hover:text-stone-900 hover:underline">{t("footer.contact")}</Link>
          <Link href="/privacy" className="hover:text-stone-800 hover:underline">{PRIVACY[lang].title}</Link>
          <Link href="/terms" className="hover:text-stone-800 hover:underline">{TERMS[lang].title}</Link>
          <span>© {new Date().getFullYear()}</span>
        </span>
      </div>
    </footer>
  );
}
