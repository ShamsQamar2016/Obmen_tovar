/*
 * Ранглар сайт билан бир хил (apps/web/src/app/globals.css): кундузги студия. Осмон рангидаги тепа қисм,
 * оқиш саҳифа, тўқ ёзув, ҳақиқийдек буюмлар. Пўлат фақат тоифа тугмаларида.
 */
export const colors = {
  brand: "#0b6b3a",
  brandDark: "#08532d",
  brandSoft: "#eaf3ee",
  ink: "#0c1a24",
  skyTop: "#5ba6d4",
  sky: "#1257b0",
  clip: "#b3261e",
  clipSoft: "#f9eceb",
  pad: "#dfe8ed",
  bg: "#f1f5f7",
  card: "#ffffff",
  text: "#0c1a24",
  body: "#33434e",
  muted: "#5f707b",
  faint: "#8a9aa4",
  border: "#dbe4e9",
  borderDeep: "#cfdbe2",
  green: "#08532d",
  greenSoft: "#d6e8de",
  amberSoft: "#f8f2e8",
  amberLine: "#e4cfac",
  amber: "#664419",
  blueSoft: "#d8e7f2",
  blue: "#1e5278",
  red: "#b3261e",
  redLine: "#e6b4b0",
  graySoft: "#eaf0f3",
  gray: "#4a5b66",
  telegram: "#1b7fc4",
  /** Пастдан чиқадиган ойналар орқасидаги соя. */
  veil: "rgba(12,26,36,0.55)",
};

export const radius = { sm: 10, md: 16, lg: 22 };

/** Эълон тури ранги: алмашув яшил, сотув тўқ, ижара кўк, текин қизил. */
export const KIND_COLORS: Record<string, { fg: string; soft: string }> = {
  swap: { fg: colors.brand, soft: colors.brandSoft },
  sale: { fg: colors.ink, soft: colors.pad },
  rent: { fg: colors.sky, soft: colors.blueSoft },
  free: { fg: colors.clip, soft: colors.clipSoft },
};

/** Илова шрифти Onest: ҳар қалинлиги алоҳида файл (app/_layout.tsx'да юкланади, components/Text.tsx танлайди). */
export const FONTS = { 400: "Onest-400", 500: "Onest-500", 600: "Onest-600", 700: "Onest-700" } as const;
