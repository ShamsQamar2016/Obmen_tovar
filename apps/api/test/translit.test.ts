import { describe, expect, it } from "vitest";
import { fixMixedScript } from "../src/lib/translit";

describe("fixMixedScript", () => {
  it("кирилл сўз ичидаги лотин ҳарфни тузатади", () => {
    expect(fixMixedScript("Mуздатгич ва xолодильник")).toBe("Муздатгич ва холодильник");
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
