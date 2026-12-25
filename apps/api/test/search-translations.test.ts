import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { matchesSearch } from "../src/services/alerts";
import { setupTestApp } from "./helpers";

/** Сайтда «Китоб Агата Мистери» кўринади, асли эса русча: кўринган ном бўйича топилиши керак. */
describe("қидирув таржималардан ҳам топади", () => {
  let t: Awaited<ReturnType<typeof setupTestApp>>;
  beforeAll(async () => {
    t = await setupTestApp();
  });
  afterAll(async () => {
    await t.app.close();
    await t.db.$disconnect();
  });

  const translations = {
    uz: { title: "Китоб Агата Мистери", description: "Болалар учун саргузашт" },
    oz: { title: "Kitob Agata Misteri", description: "Bolalar uchun sarguzasht" },
    en: { title: "Agatha Mystery book", description: "Adventure for children" },
    zh: { title: "阿加莎之谜图书", description: "儿童冒险故事" },
  };
  let bookId = "";
  let mineId = "";
  beforeEach(async () => {
    await t.reset();
    const a = await t.login("Сотувчи");
    bookId = (await t.createItem(a.auth, "Книга Агата Мистери", { description: "Приключения для детей", category: "books" })).id;
    await t.db.item.update({ where: { id: bookId }, data: { srcLang: "ru", translations } });
    // Таржимаси йўқ эълон: аввалгидек асл матни бўйича топилади.
    mineId = (await t.createItem(a.auth, "Велосипед Stels")).id;
  });

  const get = async (path: string, q: string, lang: string) =>
    (await t.app.inject({ method: "GET", url: `${path}q=${encodeURIComponent(q)}`, headers: { "accept-language": lang } })).json();
  const ids = async (q: string, lang = "uz", extra = "") => (await get(`/items?${extra}`, q, lang)).items.map((i: { id: string }) => i.id);

  it("5 тилнинг ҳар бирида кўринган ном бўйича топади, қайси тилда ўтирганидан қатъи назар", async () => {
    for (const lang of ["uz", "oz", "ru", "en", "zh"]) {
      for (const q of ["китоб", "КИТОБ", "kitob", "книга", "book", "图书"]) expect(await ids(q, lang), `${lang}: ${q}`).toEqual([bookId]);
      expect(await ids("велосипед", lang)).toEqual([mineId]);
      expect(await ids("velosiped", lang)).toEqual([mineId]);
      expect(await ids("йўқнарса", lang)).toEqual([]);
    }
  });

  it("тавсиф: асл матн ва кўрувчининг тилидагиси", async () => {
    expect(await ids("саргузашт", "uz")).toEqual([bookId]);
    expect(await ids("sarguzasht", "oz")).toEqual([bookId]);
    expect(await ids("adventure", "en")).toEqual([bookId]);
    expect(await ids("冒险", "zh")).toEqual([bookId]);
    expect(await ids("приключения", "uz")).toEqual([bookId]);
    // Кўринмайдиган бошқа тилдаги тавсиф натижани кўпайтирмайди.
    expect(await ids("adventure", "uz")).toEqual([]);
  });

  it("тоифа ва тур фильтрлари билан бирга ишлайди, махсус белгилар ҳаммасини очмайди", async () => {
    expect(await ids("китоб", "uz", "category=books&")).toEqual([bookId]);
    expect(await ids("китоб", "uz", "category=kids&")).toEqual([]);
    expect(await ids("китоб", "uz", "kind=free&")).toEqual([]);
    expect(await ids("%")).toEqual([]);
    expect(await ids("_")).toEqual([]);
  });

  it("ёзиш пайтидаги таклифлар: ҳар қандай тилдаги номдан топади, номни кўрувчи тилида қайтаради", async () => {
    const titles = async (q: string, lang: string) => (await get("/items/suggest?", q, lang)).items.map((i: { title: string }) => i.title);
    expect(await titles("кит", "uz")).toEqual(["Китоб Агата Мистери"]);
    expect(await titles("kit", "oz")).toEqual(["Kitob Agata Misteri"]);
    expect(await titles("кни", "ru")).toEqual(["Книга Агата Мистери"]);
    // Ном ичидаги сўз боши.
    expect(await titles("mys", "en")).toEqual(["Agatha Mystery book"]);
    expect(await titles("图书", "zh")).toEqual([]);
    expect(await titles("阿加", "zh")).toEqual(["阿加莎之谜图书"]);
    expect(await titles("%", "uz")).toEqual([]);
  });

  it("«Хабар бер» ҳам шу қоида билан солиштиради", () => {
    const it0 = { title: "Книга Агата Мистери", description: "Приключения для детей", wants: null, category: "books", city: "tashkent_city", free: false, translations };
    const s = (q: string) => ({ q, category: null, cities: [], free: false });
    expect(matchesSearch(s("китоб"), it0)).toBe(true);
    expect(matchesSearch(s("kitob"), it0)).toBe(true);
    expect(matchesSearch(s("саргузашт"), it0, "uz")).toBe(true);
    expect(matchesSearch(s("саргузашт"), it0, "ru")).toBe(false);
    expect(matchesSearch(s("китоб"), { ...it0, translations: null })).toBe(false);
  });
});
