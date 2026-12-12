"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/** Эълонни улашиш: Telegram'га тўғридан-тўғри ва телефоннинг ўз «Улашиш» менюси (бўлмаса — ҳаволани нусхалаш). */
export function ShareButtons({ path, title }: { path: string; title: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}${path}`;
  const text = `${t("share.text")} ${title}`;

  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title, text, url: url() });
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Фойдаланувчи ёпди — ҳеч нарса қилмаймиз.
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(`https://almashaman.uz${path}`)}&text=${encodeURIComponent(text)}`}
        onClick={(e) => {
          // Маҳаллий ёки бошқа доменда ҳам тўғри ҳавола кетсин.
          e.currentTarget.href = `https://t.me/share/url?url=${encodeURIComponent(url())}&text=${encodeURIComponent(text)}`;
        }}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#229ED9] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#1c8cc2]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.1 13 1.3 11.5c-1-.3-1.1-1 .2-1.5L20.4 2.9c.9-.3 1.7.2 1.5 1.4Z" />
        </svg>
        {t("share.telegram")}
      </a>
      <button
        type="button"
        onClick={() => void share()}
        className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
      >
        {copied ? `✓ ${t("share.copied")}` : t("share.button")}
      </button>
    </div>
  );
}
