"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Avatar } from "./ui";

export function Header() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [badge, setBadge] = useState(0);

  useEffect(() => {
    if (!user) return;
    const load = () => api.summary().then((s) => setBadge(s.incomingPending + s.activeTrades)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user, pathname]);

  const nav = (href: string, label: string, count = 0) => (
    <Link
      href={href}
      className={`relative rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-stone-100 ${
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
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-bold">
          <span className="text-2xl">📎</span>
          <span>
            Obmen <span className="text-brand">Tovar</span>
          </span>
        </Link>
        {user ? (
          <>
            <nav className="hidden items-center gap-1 sm:flex">
              {nav("/my", "Буюмларим")}
              {nav("/offers", "Таклифлар", badge)}
              {nav(`/users/${user.id}/chain`, "Занжирим")}
            </nav>
            <Link href="/items/new" className="btn-primary ml-2 !px-3 !py-2 text-sm">
              ＋ <span className="hidden sm:inline">Буюм қўшиш</span>
            </Link>
            <Link href="/profile" className="ml-1" title="Профил">
              <Avatar name={user.name} url={user.avatarUrl} size={36} />
            </Link>
          </>
        ) : (
          <Link href="/login" className="btn-primary text-sm">
            Кириш
          </Link>
        )}
      </div>
      {user && (
        <nav className="flex justify-around border-t border-stone-100 sm:hidden">
          {nav("/my", "Буюмларим")}
          {nav("/offers", "Таклифлар", badge)}
          {nav(`/users/${user.id}/chain`, "Занжирим")}
        </nav>
      )}
    </header>
  );
}
