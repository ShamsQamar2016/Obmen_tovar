import { describe, expect, it } from "vitest";
import { fixMixedScript, normalizeUzScript, uzScriptOf, uzTextToCyrillic, uzTextToLatin } from "../src/lib/translit";

describe("fixMixedScript", () => {
  it("кирилл сўз ичидаги лотин ҳарфни тузатади", () => {
    expect(fixMixedScript("Mузлатгич ва xолодильник")).toBe("Музлатгич ва холодильник");
    expect(fixMixedScript("Кофe машинаси")).toBe("Кофе машинаси");
  });
  it("лотин сўз ичидаги кирилл ҳарфни тузатади", () => {
    expect(fixMixedScript("muzlatgich vа kоfe")).toBe("muzlatgich va kofe");
  });
  it("бренд номлари ва тоза сўзларга тегмайди", () => {
    for (const s of ["iPhone'га алмашиш", "Samsung Galaxy телефон", "Philips ҳаво намлагич", "oʻyinchoq", "Galaxyда"]) {
      expect(fixMixedScript(s)).toBe(s);
    }
  });
});

describe("normalizeUzScript", () => {
  it("кирилл матндаги адашган лотин сўзни кириллга ўгиради", () => {
    expect(normalizeUzScript("Идиш юзасида ишлатилганлик izlari, тиниқ доғлар бор.", "uz")).toBe(
      "Идиш юзасида ишлатилганлик излари, тиниқ доғлар бор.",
    );
    expect(normalizeUzScript("Экранида кичик eski тирналишлар бор, o‘yinchoq ва tayyor ҳолатда.", "uz")).toBe(
      "Экранида кичик эски тирналишлар бор, ўйинчоқ ва тайёр ҳолатда.",
    );
  });
  it("брендлар, модел номлари ва рақамли бирикмаларга тегмайди", () => {
    const s = "Яхши ҳолатдаги iPhone 13 pro max телефони, Samsung Galaxy ва USB кабели билан.";
    expect(normalizeUzScript(s, "uz")).toBe(s);
  });
  it("лотин матндаги адашган кирилл сўзни лотинга ўгиради", () => {
    expect(normalizeUzScript("Yaxshi holatdagi telefon, ҳамма narsasi bor, ер bilan.", "oz")).toBe(
      "Yaxshi holatdagi telefon, hamma narsasi bor, yer bilan.",
    );
  });
  it("бошқа тилларга ва асосан бошқа ёзувдаги матнга тегмайди", () => {
    expect(normalizeUzScript("Новая вещь, izlari", "ru")).toBe("Новая вещь, izlari");
    expect(normalizeUzScript("iPhone pro max, Samsung, бор", "uz")).toBe("iPhone pro max, Samsung, бор");
  });
});

describe("ўзбек матни кирилл ⇄ лотин", () => {
  it("кириллдан лотинга: тўғри имло, бренд ва рақамларга тегмайди", () => {
    expect(uzTextToLatin("Катта алюминий қозон, ер ости. Ўйинчоқ ва ғилдирак, iPhone 13 билан. ТВ")).toBe(
      "Katta alyuminiy qozon, yer osti. Oʻyinchoq va gʻildirak, iPhone 13 bilan. TV",
    );
  });
  it("лотиндан кириллга: бренд, қисқартма ва модел номлари лотинда қолади", () => {
    expect(uzTextToCyrillic("Katta qozon, o‘yinchoq va g'ildirak. Yaxshi holatda, Samsung telefoni, USB kabel, iPhone 13 pro bilan.")).toBe(
      "Катта қозон, ўйинчоқ ва ғилдирак. Яхши ҳолатда, Samsung телефони, USB кабел, iPhone 13 pro билан.",
    );
  });
  it("ёзувни аниқлайди", () => {
    expect(uzScriptOf("Катта қозон iPhone")).toBe("uz");
    expect(uzScriptOf("Katta qozon")).toBe("oz");
  });
});
