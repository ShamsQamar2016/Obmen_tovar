"use client";

import { LANGS, LANG_NAMES, type Lang } from "@obmen/shared";
import Link from "next/link";
import { PRIVACY, TERMS } from "@/lib/legal";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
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
  const pathname = usePathname();
  const [badge, setBadge] = useState(0);

  useEffect(() => {
    if (!user) return;
    const load = () => api.summary().then((s) => setBadge(s.incomingPending + s.activeTrades)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [user, pathname]);

  const nav = (href: string, label: string, count = 0) => (
    <Link
      href={href}
      className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-stone-100 ${
        pathname.startsWith(href) ? "text-brand" : "text-stone-700"
      }`}
    >
      {label}
      {count > 0 && (
        <span className="absolute -right-1 -top-1 rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">{count}</span>
      )}
    </Link>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-white/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-bold">
          <span className="text-2xl">📎</span>
          <span className="hidden min-[400px]:inline">
            Obmen <span className="text-brand">Tovar</span>
          </span>
        </Link>
        {user && (
          <nav className="hidden items-center gap-1 md:flex">
            {nav("/my", t("nav.myItems"))}
            {nav("/offers", t("nav.offers"), badge)}
            {nav(`/users/${user.id}/chain`, t("nav.chain"))}
            {user.isAdmin && nav("/admin", `🛡 ${t("nav.admin")}`)}
          </nav>
        )}
        <LangSelect />
        {user ? (
          <>
            <Link href="/items/new" className="btn-primary ml-1 !px-3 !py-2 text-sm">
              ＋ <span className="hidden sm:inline">{t("nav.addItem")}</span>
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
        <nav className="flex justify-around border-t border-stone-100 md:hidden">
          {nav("/my", t("nav.myItems"))}
          {nav("/offers", t("nav.offers"), badge)}
          {nav(`/users/${user.id}/chain`, t("nav.chain"))}
          {user.isAdmin && nav("/admin", "🛡")}
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  const { t, lang } = useI18n();
  return (
    <footer className="mt-10 border-t border-stone-200/70">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:justify-between">
        <span className="flex items-center gap-2 font-semibold text-stone-700">
          <span className="text-xl">📎</span> Obmen <span className="-ml-1 text-brand">Tovar</span>
        </span>
        <span>{t("app.tagline")}</span>
        <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link href="/privacy" className="hover:text-stone-800 hover:underline">{PRIVACY[lang].title}</Link>
          <Link href="/terms" className="hover:text-stone-800 hover:underline">{TERMS[lang].title}</Link>
          <span>© {new Date().getFullYear()}</span>
        </span>
      </div>
    </footer>
  );
}
