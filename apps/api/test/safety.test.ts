import { isRisky, riskSignals } from "@obmen/shared";
import { describe, expect, it } from "vitest";

describe("чатдаги фирибгарлик белгилари", () => {
  it("олдиндан тўлов, карта, SMS код ва бегона ҳаволани топади", () => {
    expect(riskSignals("Олдиндан пул ташлаб қўйинг, кейин юбораман")).toContain("prepay");
    expect(riskSignals("Сделайте предоплату 50%")).toContain("prepay");
    expect(riskSignals("karta: 8600 1234 5678 9012")).toContain("card");
    expect(riskSignals("8600123456789012")).toContain("card");
    expect(riskSignals("Телефонингизга келган SMS kod ni ayting")).toContain("code");
    expect(riskSignals("Телефонга келган кодни айтинг")).toContain("code");
    expect(riskSignals("Скажите код из смс")).toContain("code");
    expect(riskSignals("Шу ердан тўланг: https://pay-olx.top/x")).toContain("link");
    expect(riskSignals("www.dostavka-uz.com га киринг")).toContain("link");
  });

  it("оддий гапларда огоҳлантирмайди", () => {
    for (const ok of [
      "Ассалому алайкум, эртага соат 5 да Чорсуда учрашамизми?",
      "Олдиндан раҳмат!",
      "Хочу задать вопрос: размер какой?",
      "Телефоним +998 90 123 45 67",
      "Менинг Telegram: t.me/ali_uz ёки @ali_uz",
      "Эълон: https://almashaman.uz/items/abc",
      "Карта (харита) бўйича Юнусобод 4-мавзе",
    ]) expect(isRisky(ok), ok).toBe(false);
  });
});
