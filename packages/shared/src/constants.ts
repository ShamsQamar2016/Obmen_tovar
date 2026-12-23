import type { TKey } from "./i18n";

export const APP_NAME = "Almashaman";

export const CATEGORIES = [
  { id: "electronics", icon: "💻" },
  { id: "phones", icon: "📱" },
  { id: "clothes", icon: "👕" },
  { id: "home", icon: "🏠" },
  { id: "furniture", icon: "🛋️" },
  { id: "transport", icon: "🚗" },
  { id: "kids", icon: "🧸" },
  { id: "sport", icon: "⚽" },
  { id: "books", icon: "📚" },
  { id: "tools", icon: "🛠️" },
  { id: "hobby", icon: "🎨" },
  { id: "pets", icon: "🐾" },
  { id: "other", icon: "📦" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

/**
 * Фақат «Текинга бераман» бўладиган тоифалар: уй ҳайвонларини алмашиб ҳам, сотиб ҳам бўлмайди,
 * фақат текинга ҳадя қилинади. Бу тоифадаги буюм алмашувга таклиф ҳам қилинмайди.
 */
export const FREE_ONLY_CATEGORIES: readonly string[] = ["pets"];
export const isFreeOnlyCategory = (id: string | null | undefined) => !!id && FREE_ONLY_CATEGORIES.includes(id);

/**
 * Эълон тури: swap — алмашаман, sale — сотаман, rent — ижарага бераман, free — текинга бераман.
 * Сотув ва ижарада харидор эгасига ёзади (сайт ичидаги суҳбат), пул сайт орқали ўтмайди.
 */
export const ITEM_KINDS = ["swap", "sale", "rent", "free"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** Нархли турлар. */
export const isPricedKind = (k: string | null | undefined): k is "sale" | "rent" => k === "sale" || k === "rent";

export const CURRENCIES = ["UZS", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];
/** Ижара муддати: нарх шу муддат учун. */
export const RENT_PERIODS = ["hour", "day", "week", "month"] as const;
export type RentPeriod = (typeof RENT_PERIODS)[number];
/** Буюм ҳолати (ихтиёрий). */
export const CONDITIONS = ["new", "used"] as const;
export type Condition = (typeof CONDITIONS)[number];
/** Нархнинг энг катта қиймати (сўмда ҳам, долларда ҳам): 100 млрд. */
export const MAX_PRICE = 100_000_000_000;
/** Эълонлар тартиби: янгилари, арзонлари ёки қимматлари олдин. */
export const ITEM_SORTS = ["new", "cheap", "expensive"] as const;
export type ItemSort = (typeof ITEM_SORTS)[number];

/** Ҳудудлар базада шу калитлар билан сақланади, номи эса таржимадан олинади (region.<id>). */
export const REGIONS = [
  "tashkent_city",
  "tashkent_district",
  "tashkent",
  "andijan",
  "bukhara",
  "jizzakh",
  "kashkadarya",
  "navoi",
  "namangan",
  "samarkand",
  "syrdarya",
  "surkhandarya",
  "fergana",
  "khorezm",
  "karakalpakstan",
] as const;

export type Region = (typeof REGIONS)[number];

export const MAX_PHOTOS = 6;
export const MAX_REVIEW_TEXT = 500;
export const MAX_REPORT_TEXT = 500;
// Сервер расмни ўзи кичрайтиради, шунинг учун 50 МП камера расмлари ҳам сиғиши керак.
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

/**
 * Келишилган алмашувда бир томон «алмашув бўлди» деб тасдиқлаб, иккинчиси шунча кун жим турса,
 * алмашув ўзи якунланади (жим турган томонга олдин Telegram'да эслатмалар боради).
 */
export const AUTO_COMPLETE_DAYS = 3;

export const categoryKey = (id: string) => `cat.${id}` as TKey;
export const regionKey = (id: string) => `region.${id}` as TKey;

/**
 * IndexNow калити (махфий эмас): сайтда /<калит>.txt файлида туради (apps/web/public).
 * Янги ёки ўзгарган эълонлар ҳақида Bing ва Яндексга дарҳол хабар бериш учун.
 */
export const INDEXNOW_KEY = "55ecfeb612054a746874ca4dbe0f2ea5";
