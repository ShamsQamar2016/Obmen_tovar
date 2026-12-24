/*
 * Ранглар сайт билан бир хил (apps/web/src/app/globals.css): яшил студия, сариқ супа, устида буюмлар.
 */
export const colors = {
  brand: "#0a8217",
  brandDark: "#07640f",
  brandSoft: "#e4f3e2",
  stage: "#0a8a1a",
  stageDeep: "#05570f",
  ink: "#0c2411",
  sun: "#ffcf12",
  sunDeep: "#d9a400",
  clip: "#e0241b",
  sky: "#1c5bff",
  pad: "#dfead6",
  padDeep: "#c3d3b8",
  bg: "#f3f7ef",
  card: "#ffffff",
  text: "#0c2411",
  body: "#33453a",
  muted: "#566555",
  faint: "#8b9988",
  border: "#dde7d6",
  borderDeep: "#cbd8c1",
  green: "#07640f",
  greenSoft: "#d6f0d5",
  amberSoft: "#fff3c4",
  amber: "#6b4a00",
  blueSoft: "#e2ebff",
  blue: "#123fb8",
  red: "#b91c1c",
  telegram: "#1b7fc4",
};

export const radius = { sm: 8, md: 12, lg: 16 };

/** Эълон тури ранги: алмашув — яшил, сотув — сариқ, ижара — кўк, текин — қизил. */
export const KIND_COLORS: Record<string, { bg: string; fg: string; soft: string }> = {
  swap: { bg: colors.brand, fg: "#fff", soft: colors.brandSoft },
  sale: { bg: colors.sun, fg: colors.ink, soft: "#fff6d1" },
  rent: { bg: colors.sky, fg: "#fff", soft: "#e6edff" },
  free: { bg: colors.clip, fg: "#fff", soft: "#ffe8e6" },
};

/** Сарлавҳа ҳарфлари (app/_layout.tsx'да юкланади). */
export const DISPLAY_FONT = "AlmashamanDisplay";
