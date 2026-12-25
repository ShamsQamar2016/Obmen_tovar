import { execFileSync } from "node:child_process";
const API = "http://localhost:4000", WEB = "http://localhost:3000";
const j = async (r) => { const t = await r.text(); if (!r.ok) throw new Error(r.status + t); return JSON.parse(t); };
const { token } = await j(await fetch(API + "/auth/dev", { method: "POST", headers: { "content-type": "application/json" }, body: '{"name":"Sinov"}' }));
const auth = { authorization: "Bearer " + token, "content-type": "application/json" };
await j(await fetch(API + "/me", { method: "PATCH", headers: auth, body: '{"ageConfirmed":true}' }));
const add = async (b) => (await j(await fetch(API + "/items", { method: "POST", headers: auth, body: JSON.stringify({ description: "", city: "tashkent_city", ...b }) }))).id;
const T = { uz: "Китоб Агата Мистери", oz: "Kitob Agata Misteri", ru: "Книга Агата Мистери", en: "Agatha Mystery book", zh: "阿加莎之谜图书" };
const book = await add({ title: T.ru, category: "books" });
const tr = Object.fromEntries(Object.entries(T).filter(([l]) => l !== "ru").map(([l, title]) => [l, { title, description: "" }]));
execFileSync("psql", [process.env.DATABASE_URL, "-c", `UPDATE "Item" SET "srcLang"='ru', translations='${JSON.stringify(tr)}' WHERE id='${book}'`]);
await add({ title: "Текин дарслик", category: "books", kind: "free" });
await add({ title: "Сотувдаги роман", category: "books", kind: "sale", price: 50000, currency: "UZS", condition: "used", city: "samarkand" });
await add({ title: "Текин стул", category: "furniture", kind: "free" });
let bad = 0;
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) bad++; };
const page = async (p, lang) => { const r = await fetch(WEB + p, { headers: { cookie: "obmen_lang=" + lang } }); return { s: r.status, h: await r.text() }; };
// React матнни бўлиб ёзиши мумкин: скриптларсиз HTML'дан қидирамиз.
const body = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "");
const cookieName = (await import("node:fs")).readFileSync("apps/web/src/lib/lang-cookie.ts", "utf8").match(/LANG_COOKIE = "(\w+)"/)[1];
const get = async (p, lang) => { const r = await fetch(WEB + p, { headers: { cookie: cookieName + "=" + lang } }); return { s: r.status, h: body(await r.text()) }; };
for (const lang of Object.keys(T)) {
  for (const p of ["/", "/c/books"]) {
    const { s, h } = await get(p, lang);
    ok(s === 200 && h.includes(T[lang]) && Object.entries(T).every(([l, x]) => l === lang || !h.includes(x)), `${lang} ${p}: номи шу тилда`);
  }
  for (const q of Object.values(T)) {
    const word = q.split(" ")[0];
    const r = await j(await fetch(`${API}/items?q=${encodeURIComponent(word)}`, { headers: { "accept-language": lang } }));
    ok(r.items.some((i) => i.id === book), `${lang} қидирув «${word}»`);
  }
  for (const p of ["/privacy", "/terms"]) { const { s, h } = await get(p, lang); ok(s === 200, `${lang} ${p}`); if (lang === "uz") ok(h.includes(p === "/privacy" ? "ўзингиз ёқсангиз" : "пул Almashaman орқали ўтмайди"), p + " янги матн"); }
}
const has = async (p, yes, no) => { const { s, h } = await get(p, "uz"); ok(s === 200 && yes.every((x) => h.includes(x)) && no.every((x) => !h.includes(x)), `${p}: бор [${yes}], йўқ [${no}]`); return h; };
await has("/free", ["Текин дарслик", "Текин стул", 'href="/c/books?kind=free"'], ["Сотувдаги роман"]);
await has("/c/books?kind=free", ["Текин дарслик", 'href="/c/furniture?kind=free"', 'href="/c/books/samarkand?kind=free"'], ["Текин стул", "Сотувдаги роман", T.uz]);
await has("/sale", ["Сотувдаги роман", 'href="/sale?city=samarkand"'], ["Текин"]. map((x) => x + " дарслик"));
await has("/sale?city=samarkand", ["Сотувдаги роман"], []);
await has("/sale?city=bukhara", [], ["Сотувдаги роман"]);
await has("/c/books?kind=sale", ["Сотувдаги роман"], ["Текин дарслик"]);
await has("/?category=furniture", ["Текин стул"], ["Сотувдаги роман"]);
await has("/?kind=free&category=books", ["Текин дарслик"], ["Текин стул"]);
await has("/c/books", [T.uz, "Сотувдаги роман", 'href="/c/furniture"', 'href="/c/books/samarkand"'], ["?kind="]);
const q = await has("/c/books?q=%D0%BA%D0%B8%D1%82%D0%BE%D0%B1", ['value="китоб"'], []);
ok((await get("/c/books?kind=xxx&city=yyy", "uz")).s === 200, "нотўғри манзил бузмайди");
ok((await get("/c/yoq", "uz")).s === 404, "йўқ тоифа 404");
console.log(bad ? `${bad} FAIL` : "ҲАММАСИ OK");
process.exit(bad ? 1 : 0);
