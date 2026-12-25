import { CATEGORY_IDS, CURRENCIES, ITEM_KINDS, ITEM_SORTS, REGIONS, type Currency, type ItemKind, type ItemSort } from "@obmen/shared";
import { freeHref, kindHref, landingHref } from "./links";

/**
 * Эълонлар рўйхатининг танлови: қидирув, тоифа, тур, ҳудуд, нарх ва тартиб.
 * Танлов саҳифа манзилида туради (/c/books?kind=free&q=агата): эълонни очиб орқага қайтилса ёки саҳифа
 * янгиланса, ўша рўйхат чиқади, ҳаволани бировга юборса ҳам бўлади.
 */
export interface FeedFilters {
  q: string;
  category: string;
  /** Бўш — ҳаммаси. */
  kind: "" | ItemKind;
  cities: string[];
  districts: string[];
  /** Нарх оралиғи «100-500» (бир томони бўш бўлиши мумкин); фақат сотув ва ижарада. */
  price: string;
  currency: Currency;
  sort: ItemSort;
}

/** Саҳифанинг ўзи белгилаб турган танлов: /c/books — тоифа, /free — тур, /c/all/samarkand — ҳудуд. */
export interface FeedBase {
  category?: string;
  city?: string;
  kind?: "" | ItemKind;
}

/** Нархи бўладиган турлар. */
export const isPriced = (kind: string) => kind === "sale" || kind === "rent";

const oneOf = <T extends string>(list: readonly T[], v: string | null): T | "" => ((list as readonly string[]).includes(v ?? "") ? (v as T) : "");
const listOf = (v: string | null) => [...new Set((v ?? "").split(",").map((x) => x.trim()).filter(Boolean))];

/** Манзилдан танловни ўқийди; нотўғри қийматлар эътиборга олинмайди. */
export function parseFeed(params: { get(name: string): string | null }, base: FeedBase = {}): FeedFilters {
  const kind = base.kind || oneOf(ITEM_KINDS, params.get("kind")) || (params.get("free") === "1" ? "free" : "");
  const cities = listOf(params.get("city")).filter((c) => (REGIONS as readonly string[]).includes(c));
  const priced = isPriced(kind);
  const price = params.get("price") ?? "";
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    category: base.category || oneOf(CATEGORY_IDS, params.get("category")),
    kind,
    cities: cities.length ? cities : base.city ? [base.city] : [],
    districts: listOf(params.get("district")),
    price: priced && /^\d{0,12}-\d{0,12}$/.test(price) && price !== "-" ? price : "",
    currency: (priced && oneOf(CURRENCIES, params.get("currency"))) || "UZS",
    sort: (priced && oneOf(ITEM_SORTS, params.get("sort"))) || "new",
  };
}

const pathOf = (path: string, params: [string, string][]) => {
  const qs = new URLSearchParams(params.filter(([, v]) => v)).toString();
  return qs ? `${path}?${qs}` : path;
};

const priceParams = (f: FeedFilters): [string, string][] =>
  isPriced(f.kind) ? [["price", f.price], ["currency", f.currency === "UZS" ? "" : f.currency], ["sort", f.sort === "new" ? "" : f.sort]] : [];

/** Бош саҳифада ҳамма танлов «/»нинг ўзида қолади (ҳудудлар браузерда эслаб қолинади). */
export function homeFeedHref(f: FeedFilters): string {
  return pathOf("/", [["q", f.q], ["category", f.category], ["kind", f.kind], ...priceParams(f)]);
}

/**
 * Танловга мос алоҳида саҳифа: тоифа ва битта ҳудуд манзилда (/c/books/samarkand), тоифасиз текин/сотув/ижара — ўз
 * саҳифасида (/free, /sale, /rent), қолгани сўроқ белгисидан кейин. Шунда «Текин» ва «Китоблар» бирга ишлайди: /c/books?kind=free.
 * `stay` — ҳозирги саҳифанинг ҳудуди: ёнига иккинчи ҳудуд қўшилса, саҳифа алмашмайди (ҳудуд танлаш ойнаси ёпилиб қолмасин).
 */
export function feedHref(f: FeedFilters, stay = ""): string {
  const one = f.cities.length > 1 ? stay : (f.cities[0] ?? "");
  let path: string;
  let shown: FeedBase;
  if (f.category) {
    path = landingHref(f.category, one);
    shown = { city: one };
  } else if (f.kind === "free") {
    path = freeHref(one);
    shown = { kind: "free", city: one };
  } else if (f.kind === "sale" || f.kind === "rent") {
    path = kindHref(f.kind);
    shown = { kind: f.kind };
  } else {
    const city = one || (f.cities[0] ?? "");
    path = landingHref("", city);
    shown = { city };
  }
  const cities = f.cities.join(",");
  return pathOf(path, [
    ["q", f.q],
    ["kind", f.kind === shown.kind ? "" : f.kind],
    ["city", cities === (shown.city ?? "") ? "" : cities],
    ["district", f.districts.join(",")],
    ...priceParams(f),
  ]);
}

/** API сўрови (GET /items). Рўйхатни таниш учун калит сифатида ҳам ишлатилади. */
export function feedParams(f: FeedFilters): Record<string, string> {
  const [min = "", max = ""] = isPriced(f.kind) ? f.price.split("-") : [];
  const byPrice = isPriced(f.kind) && (min || max || f.sort !== "new");
  return Object.fromEntries(
    Object.entries({
      q: f.q,
      category: f.category,
      free: f.kind === "free" ? "1" : "",
      kind: f.kind === "free" ? "" : f.kind,
      priceMin: min,
      priceMax: max,
      currency: byPrice ? f.currency : "",
      sort: isPriced(f.kind) && f.sort !== "new" ? f.sort : "",
      city: f.cities.join(","),
      district: f.districts.join(","),
    }).filter(([, v]) => v),
  );
}

/** Рўйхат калити: шу тил ва шу танлов учун юкланган эълонлар. */
export function feedKey(f: FeedFilters, lang: string): string {
  return `${lang}?${new URLSearchParams(feedParams(f))}`;
}
