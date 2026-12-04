import { describe, expect, it } from "vitest";
import { loadConfig, parseCloudinaryUrl } from "../src/config";
import { cloudinarySignature, cloudinaryStorage } from "../src/lib/storage";

const CFG = { cloudName: "demo-cloud", apiKey: "123456", apiSecret: "s3cr3t" };

describe("CLOUDINARY_URL", () => {
  it("тўғри манзилни ўқийди", () => {
    expect(parseCloudinaryUrl("cloudinary://123456:s3cr3t@demo-cloud")).toEqual(CFG);
    // Кабинетдан бутун қатор нусхаланса ҳам ишлайди.
    expect(parseCloudinaryUrl("CLOUDINARY_URL=cloudinary://123456:s3cr3t@demo-cloud")).toEqual(CFG);
  });
  it("бўш бўлса — Cloudinary ўчиқ", () => {
    expect(parseCloudinaryUrl("")).toBeNull();
    expect(parseCloudinaryUrl(undefined)).toBeNull();
    expect(loadConfig({ JWT_SECRET: "x".repeat(16) }).cloudinary).toBeNull();
  });
  it("нотўғри манзилда тушунарли хато беради", () => {
    expect(() => parseCloudinaryUrl("https://cloudinary.com")).toThrow(/CLOUDINARY_URL/);
    expect(() => parseCloudinaryUrl("CLOUDINARY_URL=cloudinary://<your_api_key>:<your_api_secret>@demo-cloud")).toThrow(/API Secret/);
  });
});

describe("Cloudinary'га юклаш", () => {
  it("имзо Cloudinary ҳужжатидаги мисолга мос", () => {
    const sig = cloudinarySignature(
      { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: "1315060510" },
      "abcd",
    );
    expect(sig).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("расмни имзо билан юборади ва f_auto,q_auto манзилини қайтаради", async () => {
    let sent: FormData | undefined;
    let to = "";
    const fakeFetch = (async (url: string, init: RequestInit) => {
      to = url;
      sent = init.body as FormData;
      return new Response(
        JSON.stringify({ secure_url: "https://res.cloudinary.com/demo-cloud/image/upload/v17/obmen_tovar/abc.jpg" }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const s = cloudinaryStorage(CFG, fakeFetch);
    const url = await s.save(Buffer.from([1, 2, 3]), "image/heic");

    expect(to).toBe("https://api.cloudinary.com/v1_1/demo-cloud/image/upload");
    expect(url).toBe("https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto/v17/obmen_tovar/abc.jpg");
    expect(sent!.get("api_key")).toBe("123456");
    expect(sent!.get("folder")).toBe("obmen_tovar");
    expect(sent!.get("format")).toBe("jpg"); // HEIC → JPG
    expect(sent!.get("api_secret")).toBeNull(); // махфий калит ҳеч қачон юборилмайди
    const params = Object.fromEntries(
      ["folder", "format", "timestamp", "transformation"].map((k) => [k, String(sent!.get(k))]),
    );
    expect(sent!.get("signature")).toBe(cloudinarySignature(params, "s3cr3t"));
  });

  it("Cloudinary хато берса, юклаш хато билан тугайди", async () => {
    const fakeFetch = (async () =>
      new Response(JSON.stringify({ error: { message: "Invalid Signature" } }), { status: 401 })) as unknown as typeof fetch;
    await expect(cloudinaryStorage(CFG, fakeFetch).save(Buffer.from([1]), "image/png")).rejects.toThrow(/Invalid Signature/);
  });

  it("фақат ўз папкамиздаги ва эски /uploads/ расмларини ўзиники деб билади", () => {
    const s = cloudinaryStorage(CFG);
    expect(s.owns("https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto/v17/obmen_tovar/abc.jpg")).toBe(true);
    expect(s.owns("/uploads/old.jpg")).toBe(true);
    expect(s.owns("/photos/0123456789abcdef0123456789abcdef.jpg")).toBe(true);
    expect(s.owns("https://res.cloudinary.com/other-cloud/image/upload/v1/x.jpg")).toBe(false);
    expect(s.owns("https://evil.com/x.jpg")).toBe(false);
    expect(s.owns("https://res.cloudinary.com/demo-cloud/image/upload/../x\" onerror=")).toBe(false);
  });
});
