#!/usr/bin/env python3
"""Синов нусхасини жонли сайт билан солиштиради ва илова қиладиган ишларни синаб кўради.
Жонли сайтдан фақат ўқийди. Ёзадиган синовлар фақат 127.0.0.1:4300 даги нусхада, иккита синов одами билан.
  python3 -I deploy/tekshir.py
"""
import json, struct, time, urllib.error, urllib.request, zlib

LIVE, COPY, WEB = "https://obmen-tovar-api.onrender.com", "http://127.0.0.1:4300", "http://127.0.0.1:3300"
times = {LIVE: [], COPY: []}
bad = []


def call(base, path, method="GET", body=None, token=None, raw=None, ctype=None):
    h = {"x-no-view": "1", "accept-language": "uz", "user-agent": "almashaman-sinov"}
    data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
    if data is not None:
        h["content-type"] = ctype or "application/json"
    if token:
        h["authorization"] = "Bearer " + token
    t = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(base + path, data, h, method=method), timeout=40) as r:
            code, out = r.status, r.read()
    except urllib.error.HTTPError as e:
        code, out = e.code, e.read()
    if method == "GET" and base in times:
        times[base].append(time.time() - t)
    return code, out


def norm(b):
    return b.decode("utf-8", "replace").replace("http://localhost:4300", "API").replace(LIVE, "API").replace("https://api.almashaman.uz", "API")


def check(name, ok, extra=""):
    if not ok:
        bad.append(name)
    print(("  ok    " if ok else "  XATO  ") + name + (" " + str(extra) if extra else ""))


items = json.loads(call(LIVE, "/items?limit=50")[1])["items"]
paths = ["/items?limit=50", "/items?limit=24&kind=sale", "/items?limit=24&free=1", "/items?q=" + urllib.request.quote("китоб"), "/items?q=kitob",
         "/items/suggest?q=" + urllib.request.quote("кит"), "/sitemap"] + ["/items/" + i["id"] for i in items] + ["/users/" + u for u in sorted({i["owner"]["id"] for i in items if i.get("owner")})]
diff = [p for p in paths if (lambda a, b: a[0] != b[0] or norm(a[1]) != norm(b[1]))(call(LIVE, p), call(COPY, p))]
check(f"jonli sayt bilan bir xil javob: {len(paths) - len(diff)}/{len(paths)}", not diff, [d[:30] for d in diff[:5]])
photos = [p[p.index("/photos/"):] for i in items for p in i["photos"] if "/photos/" in p]
same = sum(call(LIVE, p)[1] == call(COPY, p)[1] for p in photos[:12])
check(f"rasmlar bir xil: {same}/{len(photos[:12])}", same == len(photos[:12]))
print("  o'rtacha javob: Render %.0f ms, shu server %.0f ms (serverning o'zidan o'lchandi)" % tuple(1000 * sum(v) / len(v) for v in times.values()))

for p in ["/", "/sale", "/free", "/login", "/items/" + items[0]["id"], "/c/kids", "/privacy", "/sitemap.xml", "/?lang=ru"]:
    code, out = call(WEB, p)
    check("sahifa " + p[:20], code == 200 and len(out) > 500, code)
check("Google'ga yopiq", "Disallow: /" in call(WEB, "/robots.txt")[1].decode())
cfg = json.loads(call(COPY, "/config")[1])
check("bot, pochta va AI o'chiq", not cfg["telegramBot"] and not cfg["mail"] and not cfg["ai"])


def png(w=640, h=480):
    c = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + c(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + c(b"IDAT", zlib.compress((b"\0" + b"\x5b\xa6\xd4" * w) * h)) + c(b"IEND", b"")


def j(name, *a, want=(200, 201, 204), **k):
    code, out = call(COPY, *a, **k)
    check(name, code in want, code if code in want else out[:160])
    return json.loads(out) if out[:1] in (b"{", b"[") else None


tok, ids = [], []
for n in ("Sinov Bir", "Sinov Ikki"):
    d = j("kirish: " + n, "/auth/dev", "POST", {"name": n})
    tok.append(d["token"])
    j("yosh tasdig'i", "/me", "PATCH", {"ageConfirmed": True}, d["token"])
    b = b"--x\r\ncontent-disposition: form-data; name=\"file\"; filename=\"a.png\"\r\ncontent-type: image/png\r\n\r\n" + png() + b"\r\n--x--\r\n"
    up = j("rasm yuklash", "/uploads", "POST", raw=b, ctype="multipart/form-data; boundary=x", token=d["token"])
    it = j("e'lon berish", "/items", "POST", {"title": "Синов буюми", "description": "Синов", "category": "other", "city": "tashkent_city", "photos": [up["absoluteUrl"]]}, d["token"])
    check("rasm ochiladi", call(COPY, up["url"] + "?w=320")[1][:2] == b"\xff\xd8")
    ids.append(it["id"])
of = j("almashuv taklifi", "/offers", "POST", {"targetItemId": ids[0], "offeredItemId": ids[1], "message": "Салом"}, tok[1])
if of:
    j("xabar yozish", f"/offers/{of['id']}/messages", "POST", {"text": "Ассалому алайкум"}, tok[0])
    m = j("xabarni o'qish", f"/offers/{of['id']}/messages", token=tok[1])
    check("xabar yetib keldi", any(x["text"] == "Ассалому алайкум" for x in m))
    j("taklifni qabul qilish", f"/offers/{of['id']}/accept", "POST", token=tok[0])
for t in tok:
    for p in ("/me", "/me/items", "/me/favorites", "/me/searches", "/me/summary", "/offers?box=all"):
        j("app " + p, p, token=t)
    j("hisobni o'chirish", "/me", "DELETE", {"confirm": True}, t)
print("\n" + ("HAMMASI ISHLADI" if not bad else f"XATOLAR: {len(bad)}: {bad}"))
