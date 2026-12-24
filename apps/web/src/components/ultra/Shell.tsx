"use client";

import { PRIVACY, TERMS } from "@/lib/legal";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { BrandMark } from "@/components/BrandMark";
import { LangSelect } from "@/components/Header";
import { Avatar } from "@/components/ui";
import { plain } from "@/lib/art";
import { useAuth } from "@/lib/auth";
import { HeartIcon, useFavorites } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import "@fontsource-variable/geologica/wght.css";
import "@fontsource-variable/onest/wght.css";
import "./ultra.css";

export type Skin = "night" | "day";

/** Намуна саҳифасининг тепа ва пасти. Сайтнинг ҳамма бўлимларига ҳаволалар жойида. */
export function UltraShell({ skin, children }: { skin: Skin; children: React.ReactNode }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { ids } = useFavorites();
  const path = usePathname();
  useEffect(() => document.documentElement.style.setProperty("--header-h", "0px"), []);
  const night = skin === "night";
  const links = user
    ? [
        { href: "/my", label: t("nav.myItems") },
        { href: "/offers", label: t("nav.offers") },
        { href: `/users/${user.id}/chain`, label: t("nav.chain") },
      ]
    : [];
  return (
    <div className={`u-${skin}`}>
      <header className="bleed absolute left-0 top-0 z-30 w-screen pt-[env(safe-area-inset-top)] text-[#fff]" style={{ marginLeft: 0 }}>
        <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-1 px-4 sm:h-[72px] sm:gap-2">
          <Link href={path} className="mr-auto flex items-center gap-2.5">
            <BrandMark size={30} tile={false} color="#fff" className="-ml-1" />
            <span className={`text-[1.22rem] sm:text-[1.35rem] ${night ? "font-normal" : "font-semibold tracking-tight"}`}>Almashaman</span>
          </Link>
          <nav className="mr-3 hidden gap-6 text-[15px] md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:underline underline-offset-8">
                {l.label}
              </Link>
            ))}
          </nav>
          <LangSelect className="!text-[#fff] hover:!bg-[#fff]/15 sm:!ring-0" />
          <Link href="/favorites" aria-label={t("fav.title")} className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#fff]/15">
            <HeartIcon filled={ids.size > 0} className="h-6 w-6" />
          </Link>
          {user ? (
            <Link href="/profile" title={t("nav.profile")} className="ml-1">
              <Avatar name={user.name} url={user.avatarUrl} size={34} />
            </Link>
          ) : (
            <Link href="/login" className={`ml-1 flex h-10 items-center px-4 text-[15px] ${night ? "rounded-[4px] border border-[#fff]/35 hover:border-[#fff]" : "rounded-full bg-[#0c1a24] font-semibold hover:bg-[#0b6b3a]"}`}>
              {t("nav.loginShort")}
            </Link>
          )}
        </div>
      </header>
      {children}
      <footer className={`mt-20 border-t pb-10 pt-8 text-[15px] ${night ? "border-[#223135] text-stone-600" : "border-[#cfdbe2] text-ink/75"}`}>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <span className="mr-auto text-lg text-ink">Almashaman</span>
          <Link href="/download">{plain(t("dl.navBig"))}</Link>
          <Link href="/contact">{plain(t("footer.contact"))}</Link>
          <Link href="/privacy">{PRIVACY[lang].title}</Link>
          <Link href="/terms">{TERMS[lang].title}</Link>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
