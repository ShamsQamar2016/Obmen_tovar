/**
 * Ўзбек кирилл ⇄ лотин (қидирув учун): «telefon» ёзса «телефон» ҳам топилсин ва аксинча.
 * Аниқ имло эмас — фақат мослик топиш учун.
 */
const CYR_TO_LAT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "s", ч: "ch", ш: "sh", щ: "sh", ъ: "'",
  ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o'", қ: "q", ғ: "g'", ҳ: "h",
};

// Узунроқ бирикмалар аввал.
const LAT_TO_CYR: [string, string][] = [
  ["o'", "ў"], ["oʻ", "ў"], ["o‘", "ў"], ["g'", "ғ"], ["gʻ", "ғ"], ["g‘", "ғ"],
  ["sh", "ш"], ["ch", "ч"], ["yo", "ё"], ["yu", "ю"], ["ya", "я"], ["ye", "е"],
  ["a", "а"], ["b", "б"], ["c", "с"], ["d", "д"], ["e", "е"], ["f", "ф"], ["g", "г"], ["h", "ҳ"], ["i", "и"], ["j", "ж"],
  ["k", "к"], ["l", "л"], ["m", "м"], ["n", "н"], ["o", "о"], ["p", "п"], ["q", "қ"], ["r", "р"], ["s", "с"], ["t", "т"],
  ["u", "у"], ["v", "в"], ["w", "в"], ["x", "х"], ["y", "й"], ["z", "з"], ["'", "ъ"],
];

export function toLatin(s: string): string {
  return [...s.toLowerCase()].map((ch) => CYR_TO_LAT[ch] ?? ch).join("");
}

export function toCyrillic(s: string): string {
  let out = "";
  const low = s.toLowerCase();
  for (let i = 0; i < low.length; ) {
    const hit = LAT_TO_CYR.find(([lat]) => low.startsWith(lat, i));
    if (hit) {
      out += hit[1];
      i += hit[0].length;
    } else {
      out += low[i];
      i += 1;
    }
  }
  return out;
}

/** Сўровнинг ўзи ва бошқа ёзувдаги варианти (такрорсиз). */
export function scriptVariants(q: string): string[] {
  const base = q.trim().toLowerCase();
  const out = new Set([base, toLatin(base), toCyrillic(base)]);
  // Русча «е/э», ўзбекча «ҳ/х» фарқлари: кенгроқ топиш учун.
  for (const v of [...out]) {
    out.add(v.replace(/ҳ/g, "х"));
    out.add(v.replace(/х/g, "ҳ"));
  }
  return [...out].filter(Boolean);
}

/** LIKE учун махсус белгиларни (% _ \\) оддий белгига айлантиради. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// Кўриниши бир хил ҳарфлар (лотин ⇄ кирилл).
const LAT_LOOKALIKE: Record<string, string> = {
  A: "А", a: "а", B: "В", C: "С", c: "с", E: "Е", e: "е", H: "Н", K: "К", M: "М", O: "О", o: "о",
  P: "Р", p: "р", T: "Т", X: "Х", x: "х", y: "у", Y: "У",
};
const CYR_LOOKALIKE: Record<string, string> = Object.fromEntries(Object.entries(LAT_LOOKALIKE).map(([l, c]) => [c, l]));
const HAS_CYR = /[Ѐ-ӿ]/;
const HAS_LAT = /[A-Za-z]/;

/**
 * Сўз ичида аралашиб қолган ҳарфларни тузатади: «Mуздатгич» (лотин M) → «Муздатгич».
 * Фақат шу ўзгариш билан сўз бир ёзувли бўлиб қолса алмаштирилади: «iPhone», «Galaxyда» каби сўзларга тегмайди.
 */
export function fixMixedScript(text: string): string {
  return text.replace(/[A-Za-zЀ-ӿ]+/g, (w) => {
    if (!HAS_CYR.test(w) || !HAS_LAT.test(w)) return w;
    const toCyr = [...w].map((ch) => LAT_LOOKALIKE[ch] ?? ch).join("");
    if (!HAS_LAT.test(toCyr)) return toCyr;
    const toLat = [...w].map((ch) => CYR_LOOKALIKE[ch] ?? ch).join("");
    if (!HAS_CYR.test(toLat)) return toLat;
    return w;
  });
}
