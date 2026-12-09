import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  t = await setupTestApp();
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.reset();
});

async function upload(auth: Record<string, string>) {
  const img = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#3a7" } }).png().toBuffer();
  const boundary = "----obmen";
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n`),
    img,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const r = await t.app.inject({ method: "POST", url: "/uploads", headers: { ...auth, "content-type": `multipart/form-data; boundary=${boundary}` }, payload });
  return r.json() as { url: string; absoluteUrl: string };
}

const patchMe = (auth: Record<string, string>, payload: unknown) => t.app.inject({ method: "PATCH", url: "/me", headers: auth, payload: payload as object });

describe("профил расми", () => {
  it("ўзи юклаган расмни қўяди, алмаштирса эскиси ўчади, null — олиб ташлайди", async () => {
    const a = await t.login("Ali");
    const first = await upload(a.auth);
    const r1 = await patchMe(a.auth, { avatarUrl: first.absoluteUrl });
    expect(r1.statusCode).toBe(200);
    expect(r1.json().avatarUrl).toBe(first.absoluteUrl);
    expect((await t.db.user.findUniqueOrThrow({ where: { id: a.id } })).avatarUrl).toBe(first.url);

    const second = await upload(a.auth);
    await patchMe(a.auth, { avatarUrl: second.url });
    const oldId = /([a-f0-9]{32})/.exec(first.url)![1];
    expect(await t.db.photo.findUnique({ where: { id: oldId } })).toBeNull();

    const r3 = await patchMe(a.auth, { avatarUrl: null });
    expect(r3.json().avatarUrl).toBeNull();
  });

  it("бегона ҳаволани рад этади", async () => {
    const a = await t.login("Ali");
    const r = await patchMe(a.auth, { avatarUrl: "https://evil.example.com/x.jpg" });
    expect(r.statusCode).toBe(400);
  });

  it("бировнинг буюм расмини аватар қилиб, кейин алмаштириб, у расмни ўчириб бўлмайди", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const photo = await upload(a.auth);
    await t.createItem(a.auth, "Соат", { photos: [photo.url] });
    await patchMe(b.auth, { avatarUrl: photo.url });
    await patchMe(b.auth, { avatarUrl: null });
    const id = /([a-f0-9]{32})/.exec(photo.url)![1];
    expect(await t.db.photo.findUnique({ where: { id } })).not.toBeNull();
  });
});
