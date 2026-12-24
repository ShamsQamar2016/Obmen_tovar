"use client";

import { LANGS, LANG_NAMES, type Lang } from "@obmen/shared";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { plain } from "@/lib/art";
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
  // Телефонда фақат глобус (жой тежаш учун), катта экранда тил номи ҳам кўринади. Устида шаффоф танлагич.
  return (
    <label
      className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink transition focus-within:outline-3 focus-within:outline-sky hover:bg-white/25 ${className}`}
      title={t("common.language")}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" />
      </svg>
      <span className="hidden sm:inline">{LANG_NAMES[lang]}</span>
      <select aria-label={t("common.language")} value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0">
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

  // Шаффоф эмас: iPhone Safari тепадаги панелни шу ранг билан тўлдиради. Бош саҳифада осмон шу рангдан бошланади.
  return (
    <>
    <div aria-hidden="true" style={height != null ? { height } : undefined} className={height == null ? "h-[65px]" : undefined} />
    <header ref={ref} className="fixed inset-x-0 top-0 z-20 bg-sky-top pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1.5 px-4 sm:gap-2">
        <Link href="/" className="mr-auto flex items-center gap-2">
          <BrandMark size={32} tile={false} color="#fff" className="-ml-1 shrink-0" />
          <span className="display hidden whitespace-nowrap text-[1.25rem] text-white min-[360px]:inline sm:text-[1.4rem]">Almashaman</span>
        </Link>
        {user && (
          <nav className="mr-1 hidden items-center gap-0.5 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                title={l.label}
                aria-label={l.iconOnly ? l.label : undefined}
                className={`group relative flex items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 text-sm font-semibold transition-all duration-200 ${l.iconOnly ? "pr-1.5" : "pr-3"} ${
                  isActive(l.href)
                    ? "bg-white text-ink"
                    : "text-ink hover:bg-white/35"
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
          className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-white/25 ${pathname === "/favorites" ? "text-white" : "text-ink"}`}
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
          <Link href="/login" className="btn-primary whitespace-nowrap px-3 text-sm sm:px-4">
            <span className="sm:hidden">{t("nav.loginShort")}</span>
            <span className="hidden sm:inline">{t("nav.login")}</span>
          </Link>
        )}
      </div>
      {user && (
        <nav className="flex gap-0.5 bg-white px-1.5 py-1.5 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              aria-label={l.iconOnly ? l.label : undefined}
              className={`relative flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-[11px] font-semibold tracking-tight transition ${l.iconOnly ? "w-11 shrink-0 justify-center" : "flex-1"} ${
                isActive(l.href) ? "bg-pad text-ink" : "text-stone-500 active:bg-stone-100"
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

/** Йўналиш тугмаси белгиси: фаол бўлса — тўқ доира. */
function NavIcon({ name, active }: { name: IconName; active: boolean }) {
  return (
    <span
      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-200 ${
        active ? "bg-ink text-white" : "text-ink"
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
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-clip px-1.5 text-[11px] font-bold leading-none text-white ring-2 ring-white ${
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
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="display text-[2rem] sm:text-4xl">Almashaman</span>
            <p className="mt-1.5 text-lg text-ink/75">{t("app.tagline")}</p>
          </div>
          <Link href="/download" className="btn-primary self-start sm:self-auto">
            {plain(t("dl.navBig"))}
          </Link>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px] text-ink/75 [&_a:hover]:text-ink [&_a]:underline-offset-4 [&_a:hover]:underline">
          {channel && <Link href="/news">{t("news.title")}</Link>}
          <Link href="/contact">{plain(t("footer.contact"))}</Link>
          <Link href="/privacy">{PRIVACY[lang].title}</Link>
          <Link href="/terms">{TERMS[lang].title}</Link>
          <span className="sm:ml-auto">© {new Date().getFullYear()}</span>
        </div>
      </div>
    </footer>
  );
}
