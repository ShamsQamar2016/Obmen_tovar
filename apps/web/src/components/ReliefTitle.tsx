"use client";

import type { Lang } from "@obmen/shared";
import type { StaticImageData } from "next/image";
import type { CSSProperties } from "react";
import en1 from "@/art/word-en1.webp";
import en2 from "@/art/word-en2.webp";
import oz1 from "@/art/word-oz1.webp";
import oz2 from "@/art/word-oz2.webp";
import ru1 from "@/art/word-ru1.webp";
import ru2 from "@/art/word-ru2.webp";
import uz1 from "@/art/word-uz1.webp";
import uz2 from "@/art/word-uz2.webp";
import zh1 from "@/art/word-zh1.webp";
import { useI18n } from "@/lib/i18n";

/** Қатор матни, эни (em, ҳарфлар чизилган пайтдаги) ва Blender'да чизилган бўртма ҳарфлари. */
type Line = [text: string, width: number, img: StaticImageData];
const LINES: Record<Lang, Line[]> = {
  uz: [["Буюмни буюмга", 8.142, uz1], ["алмаштиринг", 6.771, uz2]],
  oz: [["Buyumni buyumga", 9.067, oz1], ["almashtiring", 5.972, oz2]],
  ru: [["Меняйте", 4.397, ru1], ["вещь на вещь", 6.939, ru2]],
  en: [["Swap item", 5.192, en1], ["for item", 3.827, en2]],
  zh: [["以物换物", 4, zh1]],
};

/**
 * Бош саҳифа сарлавҳаси: юзи тўқ, ён томони пўлат, соя ташлаб турган ҳарфлар.
 * Матннинг ўзи ҳақиқий (Google ва экран ўқигич кўради), расм айнан ўша ҳарфлар устига тушади;
 * расм ҳали келмаган ёки келмаса, оддий тўқ ёзув туради. Матн таржимада ўзгарса ҳам оддий ёзув чиқади.
 */
export function ReliefTitle({ className = "" }: { className?: string }) {
  const { lang, t } = useI18n();
  const text = t("home.heroTitle");
  const lines = LINES[lang];
  if (lines.map((l) => l[0]).join(lang === "zh" ? "" : " ") !== text) return <h1 className={`display text-5xl ${className}`}>{text}</h1>;
  const longest = Math.max(...lines.map((l) => l[1]));
  return (
    <h1 key={lang} className={`relief ${className}`} style={{ "--w": longest } as CSSProperties}>
      {lines.map(([line, w, img], i) => (
        <span key={line} className="relief-line" data-t={line} style={{ width: `${w}em`, "--i": i } as CSSProperties}>
          {line}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="" aria-hidden width={img.width} height={img.height} fetchPriority="high" decoding="async" draggable={false} />
          {i < lines.length - 1 && " "}
        </span>
      ))}
    </h1>
  );
}
