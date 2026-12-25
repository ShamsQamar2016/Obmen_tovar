import { describe, expect, it } from "vitest";
import { feedHref, feedKey, feedParams, homeFeedHref, parseFeed, type FeedBase, type FeedFilters } from "../../web/src/lib/feed";

/** Сайт рўйхатининг танлови манзилда туради: «орқага» қайтилганда ва янгиланганда йўқолмайди. */
const NONE: FeedFilters = { q: "", category: "", kind: "", cities: [], districts: [], price: "", currency: "UZS", sort: "new" };
const read = (href: string, base?: FeedBase) => parseFeed(new URL(href, "https://almashaman.uz").searchParams, base);

/** Next.js'даги саҳифалар: манзилнинг ўзи нимани белгилайди. */
function baseOf(href: string): FeedBase {
  const [, a, b, c] = new URL(href, "https://almashaman.uz").pathname.split("/");
  if (a === "c") return { category: b === "all" ? "" : b, city: c };
  if (a === "free") return { kind: "free", city: b };
  if (a === "sale" || a === "rent") return { kind: a };
  return {};
}

describe("рўйхат танлови манзилда", () => {
  it("бош саҳифа: қидирув, тоифа ва тур манзилга ёзилади ва қайта ўқилади", () => {
    const f: FeedFilters = { ...NONE, q: "китоб агата", category: "books", kind: "sale", price: "100-", currency: "USD", sort: "cheap" };
    expect(read(homeFeedHref(f))).toEqual(f);
    expect(homeFeedHref(NONE)).toBe("/");
    expect(homeFeedHref({ ...NONE, category: "books" })).toBe("/?category=books");
  });

  it("текин, сотув ва ижара тоифа ҳамда ҳудуд билан бирга ишлайди", () => {
    expect(feedHref({ ...NONE, kind: "free" })).toBe("/free");
    expect(feedHref({ ...NONE, kind: "free", category: "books" })).toBe("/c/books?kind=free");
    expect(feedHref({ ...NONE, kind: "sale", category: "books", cities: ["samarkand"] })).toBe("/c/books/samarkand?kind=sale");
    expect(feedHref({ ...NONE, kind: "sale", cities: ["samarkand"] })).toBe("/sale?city=samarkand");
    expect(feedHref({ ...NONE, kind: "free", cities: ["samarkand"] })).toBe("/free/samarkand");
    expect(feedParams({ ...NONE, kind: "free", category: "books" })).toEqual({ category: "books", free: "1" });
    expect(feedParams({ ...NONE, kind: "rent", category: "books" })).toEqual({ category: "books", kind: "rent" });
  });

  it("турсиз манзиллар аввалгидек (Google билган саҳифалар ўзгармайди)", () => {
    expect(feedHref(NONE)).toBe("/");
    expect(feedHref({ ...NONE, category: "books" })).toBe("/c/books");
    expect(feedHref({ ...NONE, category: "books", cities: ["samarkand"] })).toBe("/c/books/samarkand");
    expect(feedHref({ ...NONE, cities: ["samarkand"] })).toBe("/c/all/samarkand");
  });

  it("ҳар қандай танлов: ҳавола очилса, айнан ўша танлов чиқади", () => {
    for (const category of ["", "books"])
      for (const kind of ["", "swap", "sale", "rent", "free"] as const)
        for (const cities of [[], ["samarkand"], ["tashkent_city", "samarkand"]])
          for (const q of ["", "o'yinchoq & «китоб» 图书"])
            for (const stay of ["", "samarkand"]) {
              const f: FeedFilters = { ...NONE, category, kind, cities, q };
              const href = feedHref(f, stay);
              expect(read(href, baseOf(href)), href).toEqual(f);
            }
  });

  it("иккинчи ҳудуд қўшилса саҳифа алмашмайди", () => {
    expect(feedHref({ ...NONE, category: "books", cities: ["samarkand", "bukhara"] }, "samarkand")).toBe("/c/books/samarkand?city=samarkand%2Cbukhara");
  });

  it("нотўғри қийматлар ташлаб юборилади, эски ?free=1 ҳаволаси ишлайди", () => {
    expect(read("/?kind=xxx&category=yyy&city=zzz&price=abc&sort=qq")).toEqual(NONE);
    expect(read("/?free=1").kind).toBe("free");
    expect(read("/sale?price=5-10&currency=USD", { kind: "sale" })).toMatchObject({ price: "5-10", currency: "USD" });
    // Нарх фақат сотув ва ижарада.
    expect(read("/?price=5-10").price).toBe("");
  });

  it("калит тилга боғлиқ: тил алмашса рўйхат қайта олинади", () => {
    expect(feedKey(NONE, "uz")).not.toBe(feedKey(NONE, "ru"));
  });
});
