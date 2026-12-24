/* Синов учун: frame.html ичида очилганда кирган фойдаланувчи экранларини НАМУНА маълумот билан кўрсатади. Оддий очилганда ҳеч нарса қилмайди. */
(function () {
  var m = /^almashaman:(\w*):(\w*)$/.exec(window.name || "");
  if (!m) return;
  var demo = m[1] === "demo", lang = m[2];
  var get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    if (k === "obmen_lang" && lang) return lang;
    if (k === "obmen_token") return demo ? "demo" : null;
    if (k === "obmen_regions" || k === "obmen_districts") return null;
    return get.call(this, k);
  };
  Storage.prototype.setItem = function () {};
  if (!demo) return;
  var now = Date.now(), ago = function (min) { return new Date(now - min * 6e4).toISOString(); };
  var u = function (id, name) { return { id: id, name: name, city: "tashkent_city", avatarUrl: null, telegramUsername: null, phone: null, createdAt: ago(9e4) }; };
  var me = Object.assign(u("me", "Намуна Фойдаланувчи"), { lang: lang || "uz", showPhone: false, bio: "", notifyTelegram: true, telegramLinked: true, googleEmail: null, googleLinked: false, email: null, emailVerified: false, hasPassword: false, isAdmin: false, ageConfirmed: true });
  var it = function (id, title, category, owner, x) {
    return Object.assign({ id: id, title: title, description: "Ҳолати яхши, кам ишлатилган.", category: category, city: "tashkent_city", district: null, wants: null, free: false, kind: "swap", price: null, currency: null, negotiable: false, rentPeriod: null, condition: "used", photos: [], status: "ACTIVE", views: 41, createdAt: ago(300), updatedAt: ago(200), owner: owner, offersCount: 1, tradesCount: 0 }, x || {});
  };
  var A = u("a", "Азиз"), D = u("d", "Дилноза");
  var g = it("g", "Акустик гитара", "hobby", me), b = it("b", "Тоғ велосипеди", "transport", A), p = it("p", "Телефон, 128 ГБ", "phones", me, { kind: "sale", price: 1450000, currency: "UZS", negotiable: true }), k = it("k", "Болалар китоблари", "books", me, { kind: "free", free: true, status: "HIDDEN" }), c = it("c", "Дрель тўплами", "tools", D, { kind: "rent", price: 50000, currency: "UZS", rentPeriod: "day" }), so = it("s", "Диван", "furniture", D);
  var of = function (id, x) { return Object.assign({ id: id, status: "PENDING", closeReason: null, cashTopUp: 0, message: null, fromConfirmed: false, toConfirmed: false, autoCompleteAt: null, createdAt: ago(120), updatedAt: ago(30), fromUser: A, toUser: me, offeredItem: b, targetItem: g }, x || {}); };
  var offers = [of("o1", { message: "Салом! Велосипедим янги, алмашамизми?" }), of("o2", { fromUser: D, offeredItem: null, targetItem: p }), of("o3", { status: "ACCEPTED", fromUser: D, offeredItem: so, targetItem: g }), of("o4", { fromUser: me, toUser: D, offeredItem: g, targetItem: so })];
  var msgs = [{ id: "1", offerId: "o1", senderId: "me", text: "Салом! Ҳа, қизиқ. Қаерда кўрсак бўлади?", createdAt: ago(20) }, { id: "2", offerId: "o1", senderId: "a", text: "Чилонзор метроси олдида, соат 18:00 да.", createdAt: ago(12) }];
  var routes = [
    [/^\/me$/, me], [/^\/me\/summary/, { incomingPending: 2, activeTrades: 1 }], [/^\/me\/items/, [g, p, k]], [/^\/me\/favorites\/ids/, ["s"]], [/^\/me\/favorites/, [so]], [/^\/me\/searches/, []],
    [/^\/offers\/\w+\/messages/, function (path) { return /after=/.test(path) ? [] : msgs; }],
    [/^\/offers\/(\w+)/, function (path) { var id = /^\/offers\/(\w+)/.exec(path)[1]; return offers.filter(function (o) { return o.id === id; })[0]; }],
    [/^\/offers/, offers], [/^\/items\/(g|b|p|k|c|s)\/similar/, []],
    [/^\/items\/(g|b|p|k|c|s)$/, function (path) { return { g: g, b: b, p: p, k: k, c: c, s: so }[path.slice(7)]; }],
    [/^\/users\/me\/chain/, []], [/^\/users\/me/, { user: me, bio: null, items: [g, p], tradesCount: 0, rating: { avg: 5, count: 1 }, reviews: [] }],
  ];
  var real = window.fetch;
  window.fetch = function (url, init) {
    var path = String(url).replace(/^https:\/\/[^/]+/, "");
    if (/^\/(me|offers)|^\/items\/\w$|^\/items\/\w\/|^\/users\/me/.test(path) || (init && init.method && init.method !== "GET")) {
      for (var i = 0; i < routes.length; i++) if (routes[i][0].test(path)) { var v = routes[i][1]; if (typeof v === "function") v = v(path); return Promise.resolve(new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } })); }
      return Promise.resolve(new Response(JSON.stringify({ error: { message: "Намуна" } }), { status: 400, headers: { "content-type": "application/json" } }));
    }
    return real.call(window, url, init);
  };
})();
