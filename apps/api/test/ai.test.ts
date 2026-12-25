import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AiClient, AiDescription, AiSwaps, AiTranslation, AiVerdict, ModerationInput, SwapListing } from "../src/services/ai";
import { cleanTerms } from "../src/services/ai";
import { setupTestApp } from "./helpers";

/** Claude ўрнига: жавобларни тест ўзи беради, чақирувларни ёзиб боради. */
class FakeAi implements AiClient {
  description: AiDescription | null = null;
  verdict: AiVerdict = { decision: "ok", reason: "OTHER", note: "", religious: false };
  described: { images: number; lang: string }[] = [];
  moderated: ModerationInput[] = [];
  async describe(images: Buffer[], lang: string) {
    this.described.push({ images: images.length, lang });
    return this.description;
  }
  async moderate(input: ModerationInput) {
    this.moderated.push(input);
    return this.verdict;
  }
  swapCalls: { item: SwapListing; candidates: SwapListing[] }[] = [];
  /** Номзодлар рўйхатидан номи бўйича танлайди (тартиб рақамини ўзи топади). */
  swapPick: string[] = [];
  async suggestSwaps({ item, candidates }: { item: SwapListing; candidates: SwapListing[] }): Promise<AiSwaps> {
    this.swapCalls.push({ item, candidates });
    const picks = this.swapPick.map((title) => ({ n: candidates.findIndex((c) => c.title === title) + 1, reason: `${title} сизга мос` }));
    return { picks: [...picks, { n: 99, reason: "йўқ" }, ...picks.slice(0, 1)], ideas: [{ label: "Самокат", searchTerms: ["samokat"] }] };
  }
  translated: { title: string; description: string }[] = [];
  /** null — рад этилади; "throw" — хато беради. */
  translation: AiTranslation | null | "throw" = null;
  async translate(input: { title: string; description: string }) {
    this.translated.push(input);
    if (this.translation === "throw") throw new Error("ai down");
    return this.translation;
  }
}

const ai = new FakeAi();
let t: Awaited<ReturnType<typeof setupTestApp>>;
const ADMIN_TG = 999002n;

beforeAll(async () => {
  t = await setupTestApp({ ai, env: { ADMIN_TELEGRAM_IDS: `${ADMIN_TG}` } });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.db.$executeRawUnsafe('TRUNCATE "Report", "Review", "Photo" CASCADE');
  await t.reset();
  ai.description = null;
  ai.verdict = { decision: "ok", reason: "OTHER", note: "", religious: false };
  ai.described = [];
  ai.moderated = [];
  ai.swapCalls = [];
  ai.swapPick = [];
  ai.translated = [];
  ai.translation = null;
});

async function upload(auth: Record<string, string>) {
  const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#c00" } }).png().toBuffer();
  const boundary = "----obmen";
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n`),
    png,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const r = await t.app.inject({
    method: "POST",
    url: "/uploads",
    headers: { ...auth, "content-type": `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  expect(r.statusCode).toBe(201);
  return r.json() as { url: string; absoluteUrl: string };
}

const bike: AiDescription = {
  liveAnimal: false,
  pet: false,
  medicine: false,
  isItem: true,
  title: "Болалар велосипеди",
  category: "kids",
  description: "Қизил рангли болалар велосипеди.",
  wants: "Самокат ёки конструктор",
  swapIdeas: [{ label: "Самокат", searchTerms: ["samokat", "самокат"] }],
  keywords: ["velosiped", "велосипед", "ve"],
};

describe("AI: расмдан эълон", () => {
  it("майдонларни тўлдиради ва сайтдаги мос эълонларни топади", async () => {
    const me = await t.login("Мен");
    const other = await t.login("Бошқа");
    const seeker = await t.createItem(other.auth, "Китоблар тўплами", { wants: "Болаларга велосипед керак" });
    const scooter = await t.createItem(other.auth, "Самокат Xiaomi");
    await t.createItem(other.auth, "Дазмол");
    await t.createItem(me.auth, "Менинг самокатим"); // ўзиники чиқмаслиги керак
    ai.description = bike;

    const ph = await upload(me.auth);
    const r = await t.app.inject({
      method: "POST",
      url: "/ai/describe",
      headers: { ...me.auth, "accept-language": "ru" },
      payload: { photos: [ph.absoluteUrl] },
    });
    expect(r.statusCode).toBe(200);
    const body = r.json();
    expect(body).toMatchObject({ title: bike.title, category: "kids", wants: bike.wants, swapIdeas: ["Самокат"] });
    expect(body.matches.wantedBy.map((i: { id: string }) => i.id)).toEqual([seeker.id]);
    expect(body.matches.forYou.map((i: { id: string }) => i.id)).toEqual([scooter.id]);
    expect(ai.described).toEqual([{ images: 1, lang: "ru" }]);
  });

  it("расмда буюм бўлмаса 422, бегона расм 400, AI ўчиқ бўлса 503", async () => {
    const me = await t.login("Мен");
    const ph = await upload(me.auth);
    ai.description = { ...bike, isItem: false };
    const r = await t.app.inject({ method: "POST", url: "/ai/describe", headers: me.auth, payload: { photos: [ph.url] } });
    expect(r.statusCode).toBe(422);
    expect(r.json().error.code).toBe("ai_no_item");

    ai.description = { ...bike, liveAnimal: true, isItem: false };
    const cat = await t.app.inject({ method: "POST", url: "/ai/describe", headers: me.auth, payload: { photos: [ph.url] } });
    expect(cat.statusCode).toBe(422);
    expect(cat.json().error.code).toBe("live_animal");

    // Уй ҳайвони: «Уй ҳайвонлари» тоифасида, текин эълон учун қоралама.
    ai.description = { ...bike, liveAnimal: true, pet: true, isItem: false, title: "Мушукча" };
    const pet = await t.app.inject({ method: "POST", url: "/ai/describe", headers: me.auth, payload: { photos: [ph.url] } });
    expect(pet.statusCode, pet.body).toBe(200);
    expect(pet.json()).toMatchObject({ title: "Мушукча", category: "pets", wants: "", swapIdeas: [] });

    ai.description = { ...bike, medicine: true };
    const pills = await t.app.inject({ method: "POST", url: "/ai/describe", headers: me.auth, payload: { photos: [ph.url] } });
    expect(pills.statusCode).toBe(422);
    expect(pills.json().error.code).toBe("medicine");

    const bad = await t.app.inject({
      method: "POST",
      url: "/ai/describe",
      headers: me.auth,
      payload: { photos: ["https://evil.example.com/x.jpg"] },
    });
    expect(bad.statusCode).toBe(400);
    expect((await t.app.inject({ method: "POST", url: "/ai/describe", payload: { photos: [ph.url] } })).statusCode).toBe(401);

    const off = await setupTestApp({ ai: null });
    const u = await off.login("Мен2");
    const r2 = await off.app.inject({ method: "POST", url: "/ai/describe", headers: u.auth, payload: { photos: [ph.url] } });
    expect(r2.statusCode).toBe(503);
    expect((await off.app.inject({ method: "GET", url: "/config" })).json().ai).toBe(false);
    await off.app.close();
    await off.db.$disconnect();
    expect((await t.app.inject({ method: "GET", url: "/config" })).json().ai).toBe(true);
  });

  it("қидирув сўзларини тозалайди", () => {
    expect(cleanTerms([" Velo ", "velo", "ab", "50%_off", "x".repeat(50)])).toEqual(["velo", "50off"]);
  });
});

describe("AI: эълонларни текшириш", () => {
  async function admin() {
    const a = await t.login("Админ");
    await t.db.user.update({ where: { id: a.id }, data: { telegramId: ADMIN_TG } });
    return a;
  }

  it("оддий эълонга тегмайди", async () => {
    const u = await t.login("Сотувчи");
    const ph = await upload(u.auth);
    await t.createItem(u.auth, "Эски стул", { photos: [ph.absoluteUrl] });
    await t.ctx.aiModeration.idle();
    expect(ai.moderated).toHaveLength(1);
    expect(ai.moderated[0]).toMatchObject({ title: "Эски стул" });
    expect(ai.moderated[0].images).toHaveLength(1);
    expect(await t.db.report.count()).toBe(0);
  });

  it("шубҳали эълон: админга AI шикояти, эълон қолади", async () => {
    const a = await admin();
    const u = await t.login("Сотувчи");
    ai.verdict = { decision: "review", reason: "FRAUD", note: "Олдиндан пул сўраяпти", religious: false };
    const item = await t.createItem(u.auth, "Арзон iPhone, олдиндан тўлов");
    await t.ctx.aiModeration.idle();
    await new Promise((r) => setTimeout(r, 30));

    const reports = (await t.app.inject({ method: "GET", url: "/admin/reports", headers: a.auth })).json();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ reason: "FRAUD", reporter: null, item: { id: item.id, status: "ACTIVE" } });
    expect(reports[0].text).toContain("Олдиндан пул сўраяпти");
    const ev = t.notifier.events.find((e) => e.type === "report_new");
    expect(ev && ev.type === "report_new" && ev.admins.map((x) => x.id)).toEqual([a.id]);

    // Қайта таҳрирланса — шикоят такрорланмайди, янгиланади.
    ai.verdict = { decision: "review", reason: "SPAM", note: "Реклама", religious: false };
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { description: "Янги матн" } });
    await t.ctx.aiModeration.idle();
    expect(await t.db.report.count()).toBe(1);
    expect((await t.db.report.findFirstOrThrow()).reason).toBe("SPAM");
  });

  it("тақиқланган эълон олиб ташланади, эгаси огоҳлантирилади", async () => {
    await admin();
    const u = await t.login("Сотувчи");
    ai.verdict = { decision: "remove", reason: "PROHIBITED", note: "Қурол", religious: false };
    const item = await t.createItem(u.auth, "Ов милтиғи");
    await t.ctx.aiModeration.idle();
    await new Promise((r) => setTimeout(r, 30));
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).status).toBe("REMOVED");
    expect(t.notifier.events.some((e) => e.type === "item_removed")).toBe(true);
    const rep = await t.db.report.findFirstOrThrow();
    expect(rep).toMatchObject({ reporterId: null, status: "OPEN", reason: "PROHIBITED" });
  });

  it("матн ўзгармаса ёки фақат ҳолат ўзгарса, қайта текширилмайди; админ эълонлари текширилмайди", async () => {
    const u = await t.login("Сотувчи");
    const item = await t.createItem(u.auth, "Китоб");
    await t.ctx.aiModeration.idle();
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { title: "Китоб", status: "HIDDEN" } });
    await t.ctx.aiModeration.idle();
    expect(ai.moderated).toHaveLength(1);

    const a = await admin();
    await t.createItem(a.auth, "Админ буюми");
    await t.ctx.aiModeration.idle();
    expect(ai.moderated).toHaveLength(1);
  });
});

describe("AI: «Алмаштириш» — буюмга мос вариантлар", () => {
  it("номзодлар: ўзиники ва аллақачон таклиф қилинганлар йўқ, ҳудуд филтри, нотўғри рақамлар ташланади, кеш", async () => {
    const me = await t.login("Эга");
    const b = await t.login("Бобур");
    const bike = await t.createItem(me.auth, "Велосипед болалар", { wants: "Самокат" });
    await t.createItem(me.auth, "Менинг китобим");
    const scooter = await t.createItem(b.auth, "Самокат электр");
    const laptop = await t.createItem(b.auth, "Ноутбук эски", { wants: "велосипед" });
    await t.createItem(b.auth, "Чайнак", { city: "samarkand" });
    const offeredAlready = await t.createItem(b.auth, "Гитара");
    await t.app.inject({ method: "POST", url: "/offers", headers: me.auth, payload: { targetItemId: offeredAlready.id, offeredItemId: bike.id } });
    ai.swapPick = ["Ноутбук эски", "Самокат электр"];

    const r = await t.app.inject({ method: "POST", url: "/ai/swap", headers: me.auth, payload: { itemId: bike.id } });
    expect(r.statusCode).toBe(200);
    const titles = ai.swapCalls[0].candidates.map((c) => c.title);
    expect(titles).toEqual(expect.arrayContaining(["Самокат электр", "Ноутбук эски", "Чайнак"]));
    expect(titles).not.toContain("Менинг китобим");
    expect(titles).not.toContain("Гитара");
    expect(ai.swapCalls[0].item.title).toBe("Велосипед болалар");
    const body = r.json();
    expect(body.picks.map((p: { item: { id: string } }) => p.item.id)).toEqual([laptop.id, scooter.id]);
    expect(body.picks[0].reason).toBe("Ноутбук эски сизга мос");
    expect(body.ideas).toEqual(["Самокат"]);

    // Қайта очилса — кешдан, AI қайта чақирилмайди.
    await t.app.inject({ method: "POST", url: "/ai/swap", headers: me.auth, payload: { itemId: bike.id } });
    expect(ai.swapCalls).toHaveLength(1);

    // Ҳудуд филтри.
    await t.app.inject({ method: "POST", url: "/ai/swap", headers: me.auth, payload: { itemId: bike.id, cities: ["tashkent_city"] } });
    expect(ai.swapCalls[1].candidates.map((c) => c.title)).not.toContain("Чайнак");

    // Бошқанинг буюми учун сўраб бўлмайди.
    expect((await t.app.inject({ method: "POST", url: "/ai/swap", headers: b.auth, payload: { itemId: bike.id } })).statusCode).toBe(404);
    expect((await t.app.inject({ method: "POST", url: "/ai/swap", payload: { itemId: bike.id } })).statusCode).toBe(401);
  });
});

describe("диний адабиёт админ рухсати билан чиқади", () => {
  async function admin() {
    const a = await t.login("Админ");
    await t.db.user.update({ where: { id: a.id }, data: { telegramId: ADMIN_TG } });
    return a;
  }
  const visible = async (id: string) => (await t.app.inject({ method: "GET", url: `/items/${id}` })).statusCode;
  const inFeed = async (id: string) => ((await t.app.inject({ method: "GET", url: "/items" })).json().items as { id: string }[]).some((i) => i.id === id);

  it("номида «Қуръон» бўлса — дарҳол «Текширувда», админ тасдиқлагач ҳамма кўради", async () => {
    const a = await admin();
    const u = await t.login("Сотувчи");
    const item = await t.createItem(u.auth, "Қуръони карим, янги");
    expect(item.status).toBe("PENDING");
    await t.ctx.aiModeration.idle();
    expect(await visible(item.id)).toBe(404);
    expect(await inFeed(item.id)).toBe(false);
    // Эгаси ўзи кўради, лекин алмашувга қўя олмайди ва таклиф қила олмайди.
    expect((await t.app.inject({ method: "GET", url: `/items/${item.id}`, headers: u.auth })).statusCode).toBe(200);
    const relist = await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { status: "ACTIVE" } });
    expect(relist.statusCode).toBe(409);
    const other = await t.login("Харидор");
    const target = await t.createItem(other.auth, "Велосипед");
    const offer = await t.app.inject({ method: "POST", url: "/offers", headers: u.auth, payload: { targetItemId: target.id, offeredItemId: item.id } });
    expect(offer.statusCode).toBe(409);
    // Эгасига хабар, админга шикоят.
    expect(t.notifier.events.some((e) => e.type === "item_pending" && e.item.id === item.id)).toBe(true);
    const reports = (await t.app.inject({ method: "GET", url: "/admin/reports", headers: a.auth })).json();
    expect(reports).toHaveLength(1);
    expect(reports[0].item).toMatchObject({ id: item.id, status: "PENDING" });
    const pending = (await t.app.inject({ method: "GET", url: "/admin/items?status=PENDING", headers: a.auth })).json();
    expect(pending.map((i: { id: string }) => i.id)).toEqual([item.id]);

    // Оддий фойдаланувчи тасдиқлай олмайди; админ тасдиқлайди.
    expect((await t.app.inject({ method: "POST", url: `/admin/items/${item.id}/approve`, headers: u.auth })).statusCode).toBe(403);
    expect((await t.app.inject({ method: "POST", url: `/admin/items/${item.id}/approve`, headers: a.auth })).statusCode).toBe(200);
    expect(await visible(item.id)).toBe(200);
    expect(await inFeed(item.id)).toBe(true);
    expect(t.notifier.events.some((e) => e.type === "item_approved" && e.item.id === item.id)).toBe(true);
    expect(await t.db.report.count({ where: { status: "OPEN" } })).toBe(0);

    // Тасдиқлангандан кейин яшириб, қайта қўйса — яна сўралмайди; матнни ўзгартирса — қайта текширувга.
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { status: "HIDDEN" } });
    const back = await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { status: "ACTIVE" } });
    expect(back.json().status).toBe("ACTIVE");
    const edited = await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { description: "Қуръон, тафсири билан" } });
    expect(edited.json().status).toBe("PENDING");
  });

  it("AI расмдан диний китоб деб топса — «Текширувда»га ўтади, келган таклифлар ёпилади", async () => {
    await admin();
    const u = await t.login("Сотувчи");
    const item = await t.createItem(u.auth, "Эски китоб");
    const b = await t.login("Харидор");
    const mine = await t.createItem(b.auth, "Соат");
    await t.ctx.aiModeration.idle();
    const offer = (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: item.id, offeredItemId: mine.id } })).json();

    ai.verdict = { decision: "ok", reason: "OTHER", note: "Инжил китоби", religious: true };
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { description: "Қалин муқовали" } });
    await t.ctx.aiModeration.idle();
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).status).toBe("PENDING");
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: offer.id } })).status).not.toBe("PENDING");
    expect((await t.db.report.findFirstOrThrow()).text).toContain("Инжил");
  });

  it("оддий китоб ва «Ислом» исми текширувга тушмайди", async () => {
    const u = await t.login("Ислом");
    const a = await t.createItem(u.auth, "Тарих китоби", { description: "Ислом акадан олинган, яхши ҳолатда" });
    expect(a.status).toBe("ACTIVE");
  });
});

describe("AI: эълон матни таржимаси", () => {
  // Ҳақиқий таржимадаги каби: русчада ўзбек ҳарфи, инглиз ва хитойчада кирилл сўз қолмайди.
  const ruOf = (x: string) => x.replace(/қ/g, "к").replace(/Қ/g, "К");
  const tr = (title: string, description = ""): AiTranslation => ({
    sourceLang: "uz",
    mixed: false,
    messy: false,
    uz: { title: "", description: "" },
    ru: { title: `${ruOf(title)} (ru)`, description: description && `${ruOf(description)} (ru)` },
    en: { title: `Item ${title.length} (en)`, description: description && "Text (en)" },
    zh: { title: `Item ${title.length} (zh)`, description: description && "Text (zh)" },
  });
  const get = (url: string, lang: string) => t.app.inject({ method: "GET", url, headers: { "accept-language": lang } });

  it("янги эълон фонда таржима қилинади; ҳар ким ўз тилида кўради, асл матн ўзгармайди", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = tr("Қозон", "Катта қозон");
    const item = await t.createItem(u.auth, "Қозон", { description: "Катта қозон" });
    await t.ctx.translator.idle();
    expect(ai.translated).toEqual([{ title: "Қозон", description: "Катта қозон" }]);

    const ru = (await get(`/items/${item.id}`, "ru")).json();
    expect(ru).toMatchObject({ title: "Қозон", description: "Катта қозон", tr: { title: "Козон (ru)", description: "Катта козон (ru)", from: "uz" } });
    // Асл тилда кўрувчига таржима берилмайди; лотин ёзувига код ўгиради.
    expect((await get(`/items/${item.id}`, "uz")).json().tr).toBeUndefined();
    expect((await get(`/items/${item.id}`, "oz")).json().tr).toMatchObject({ title: "Qozon", description: "Katta qozon" });
    // Рўйхатда ҳам.
    const list = (await get("/items", "en")).json();
    const row = (list.items ?? list).find((i: { id: string }) => i.id === item.id);
    expect(row.tr.title).toBe("Item 5 (en)");
  });

  it("таржимасиз қолган сўз бўлса, бир марта қайта сўралади", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = { ...tr("Стул"), en: { title: "Стул chair", description: "" } };
    await t.createItem(u.auth, "Стул");
    await t.ctx.translator.idle();
    expect(ai.translated).toHaveLength(2);
  });

  it("бошқа тилдаги эълон: ўзбекча таржимани AI беради, лотинини код ўгиради", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = {
      sourceLang: "ru",
      mixed: false,
      messy: false,
      uz: { title: "Эски стул", description: "Яхши ҳолатда" },
      ru: { title: "", description: "" },
      en: { title: "Old chair", description: "Good condition" },
      zh: { title: "旧椅子", description: "状况良好" },
    };
    const item = await t.createItem(u.auth, "Старый стул", { description: "В хорошем состоянии" });
    await t.ctx.translator.idle();
    expect((await get(`/items/${item.id}`, "uz")).json().tr).toMatchObject({ title: "Эски стул", from: "ru" });
    expect((await get(`/items/${item.id}`, "oz")).json().tr).toMatchObject({ title: "Eski stul", description: "Yaxshi holatda" });
    expect((await get(`/items/${item.id}`, "ru")).json().tr).toBeUndefined();
  });

  it("аралаш тилдаги эълон: ҳар бир майдон алоҳида; асл тилдаги кўрувчига ҳам бошқа майдон таржимаси", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = {
      sourceLang: "oz",
      // Модель аралаш эканини сезмади — код ёзувлардан аниқлайди.
      mixed: false,
      messy: false,
      uz: { title: "Сенсорли экранли Android смартфон", description: "Honor X5es сотаман, янги, 1 кун бўлди." },
      // Сарлавҳа аслида русча — модель бўш қолдирди: асл сарлавҳа олинади.
      ru: { title: "", description: "Продаю Honor X5es, новый, 1 день." },
      en: { title: "Android smartphone with touchscreen", description: "Selling Honor X5es, new, 1 day old." },
      zh: { title: "触屏安卓智能手机", description: "出售 Honor X5es，全新，用了1天。" },
    };
    const item = await t.createItem(u.auth, "Смартфон на Android с сенсорным экраном", { description: "xonor x5es sotladi yengi 1 kun boldi" });
    await t.ctx.translator.idle();
    expect((await get(`/items/${item.id}`, "ru")).json().tr).toMatchObject({
      title: "Смартфон на Android с сенсорным экраном",
      description: "Продаю Honor X5es, новый, 1 день.",
      from: "oz",
    });
    expect((await get(`/items/${item.id}`, "uz")).json().tr).toMatchObject({ title: "Сенсорли экранли Android смартфон" });
    // Лотин ёзувидаги кўрувчи ҳам (асл тили) — тўғри ёзилган ва сарлавҳаси ўзбекча.
    expect((await get(`/items/${item.id}`, "oz")).json().tr).toMatchObject({
      title: "Sensorli ekranli Android smartfon",
      description: "Honor X5es sotaman, yangi, 1 kun boʻldi.",
    });
  });

  it("хатолари кўп ўзбекча матн: кириллчасини AI тўғри ёзади, асл ёзувдагига таржима йўқ", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = {
      sourceLang: "oz",
      // Модель хатоларни сезмади — код ўзи аниқлайди.
      mixed: false,
      messy: false,
      uz: { title: "Телефон", description: "Янги, айби йўқ" },
      ru: { title: "Телефон", description: "Новый, без дефектов" },
      en: { title: "Phone", description: "New, no defects" },
      zh: { title: "手机", description: "全新，无缺陷" },
    };
    const item = await t.createItem(u.auth, "telfon", { description: "yengi aybi yo" });
    await t.ctx.translator.idle();
    expect((await get(`/items/${item.id}`, "uz")).json().tr).toMatchObject({ title: "Телефон", description: "Янги, айби йўқ" });
    expect((await get(`/items/${item.id}`, "oz")).json().tr).toBeUndefined();
  });

  it("тоза ўзбекча матн: кириллчасини код ўгиради (асл сўзлар сақланади)", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = {
      sourceLang: "oz",
      mixed: false,
      messy: false,
      uz: { title: "Катта қозон", description: "Яхши ҳолатда, 10 литр." },
      ru: { title: "Большой казан", description: "В хорошем состоянии, 10 литров." },
      en: { title: "Big pot", description: "Good condition, 10 liters." },
      zh: { title: "大锅", description: "状况良好，10升。" },
    };
    const item = await t.createItem(u.auth, "Katta qozon", { description: "Yaxshi holatda, 10 litr" });
    await t.ctx.translator.idle();
    expect((await get(`/items/${item.id}`, "uz")).json().tr).toMatchObject({ title: "Катта қозон", description: "Яхши ҳолатда, 10 литр" });
  });

  it("матн ўзгарса — эски таржима ўчади ва қайта таржима қилинади; фақат ҳолат ўзгарса — йўқ", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = tr("Стул");
    const item = await t.createItem(u.auth, "Стул");
    await t.ctx.translator.idle();

    ai.translation = tr("Эски стул");
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { title: "Эски стул" } });
    expect((await get(`/items/${item.id}`, "ru")).json().tr).toBeUndefined();
    await t.ctx.translator.idle();
    expect((await get(`/items/${item.id}`, "ru")).json().tr.title).toBe("Эски стул (ru)");

    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { status: "HIDDEN" } });
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { status: "ACTIVE" } });
    await t.ctx.translator.idle();
    expect(ai.translated).toHaveLength(2);
  });

  it("таржима пайтида матн ўзгарса, эски таржима ёзилмайди", async () => {
    const u = await t.login("Сотувчи");
    const item = await t.createItem(u.auth, "Велосипед");
    await t.ctx.translator.idle();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const orig = ai.translate.bind(ai);
    ai.translate = async (input) => {
      await gate;
      return tr(input.title);
    };
    t.ctx.translator.queue(item.id);
    await new Promise((r) => setTimeout(r, 20));
    await t.db.item.update({ where: { id: item.id }, data: { title: "Янги велосипед" } });
    release();
    await t.ctx.translator.idle();
    ai.translate = orig;
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).translations).toBeNull();
  });

  it("хато бўлса уринишлар саналади; эскиларини сўриб олиш 3 марта хатодан кейин тўхтайди", async () => {
    const u = await t.login("Сотувчи");
    ai.translation = "throw";
    const item = await t.createItem(u.auth, "Китоб");
    await t.ctx.translator.idle();
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).trFails).toBe(1);

    expect(await t.ctx.translator.sweep()).toBe(1);
    await t.ctx.translator.idle();
    await t.ctx.translator.sweep();
    await t.ctx.translator.idle();
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).trFails).toBe(3);
    expect(await t.ctx.translator.sweep()).toBe(0);

    // Матн ўзгарса — яна уринилади.
    ai.translation = tr("Эски китоб");
    await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: u.auth, payload: { title: "Эски китоб" } });
    await t.ctx.translator.idle();
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).trFails).toBe(0);
    expect((await get(`/items/${item.id}`, "zh")).json().tr.title).toBe("Item 10 (zh)");
  });
});
