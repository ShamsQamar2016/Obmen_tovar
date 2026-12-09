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
 * Сўз ичида аралашиб қолган ҳарфларни тузатади: «Mузлатгич» (лотин M) → «Музлатгич».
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

// Тўғри имло билан ўгириш (AI матни учун; қидирувдаги toLatin/toCyrillic'дан аниқроқ).
const APOS = "['ʻ‘’`ʼ]";
const LAT2CYR: [RegExp, string][] = [
  [new RegExp(`o${APOS}`, "g"), "ў"],
  [new RegExp(`g${APOS}`, "g"), "ғ"],
  [/sh/g, "ш"],
  [/ch/g, "ч"],
  [/^ye/, "е"],
  [/yo/g, "ё"],
  [/yu/g, "ю"],
  [/ya/g, "я"],
  [/^e/, "э"],
  [new RegExp(APOS, "g"), "ъ"],
];
const LAT1: Record<string, string> = {
  a: "а", b: "б", c: "с", d: "д", e: "е", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н",
  o: "о", p: "п", q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", w: "в", x: "х", y: "й", z: "з",
};
const CYR1: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "ʼ", ы: "i", ь: "",
  э: "e", ё: "yo", ю: "yu", я: "ya", ў: "oʻ", қ: "q", ғ: "gʻ", ҳ: "h",
};
const VOWELS_CYR = /[аоуиэеёюяў]/;

function capLike(src: string, out: string): string {
  return src[0] !== src[0].toLowerCase() ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

/** Битта ўзбекча лотин сўз → кирилл: «izlari» → «излари», «o‘yinchoq» → «ўйинчоқ». */
export function uzLatinWordToCyrillic(word: string): string {
  let w = word.toLowerCase();
  for (const [re, to] of LAT2CYR) w = w.replace(re, to);
  return capLike(word, [...w].map((ch) => LAT1[ch] ?? ch).join(""));
}

/** Битта ўзбекча кирилл сўз → лотин: «ўйинчоқ» → «oʻyinchoq», «ер» → «yer». */
export function uzCyrillicWordToLatin(word: string): string {
  const w = word.toLowerCase();
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    // «е» сўз бошида ёки унлидан кейин — «ye».
    if (ch === "е") out += i === 0 || VOWELS_CYR.test(w[i - 1]) ? "ye" : "e";
    else out += CYR1[ch] ?? ch;
  }
  return capLike(word, out);
}

const WORD = new RegExp(`[A-Za-zЀ-ӿ]+(?:${APOS}[A-Za-zЀ-ӿ]+)*`, "g");
const IS_LAT = new RegExp(`^[a-z]+(?:${APOS}[a-z]+)*$`);
const IS_CYR = /^[Ѐ-ӿ]+$/;

/**
 * AI баъзан кирилл матн ичига битта-иккита лотинча сўз қўшиб юборади («ишлатилганлик izlari»).
 * Шундай «адашган» сўзни матн ёзувига ўгиради. Тегмайди: бош ҳарфли/катта ҳарфли сўзлар (iPhone, Samsung, USB),
 * рақамли сўзлар ва ёнида шу ёзувдаги бошқа сўз турган бирикмалар («Galaxy note pro»).
 */
export function normalizeUzScript(text: string, lang: string): string {
  if (lang !== "uz" && lang !== "oz") return text;
  const toCyr = lang === "uz";
  const words = [...text.matchAll(WORD)].map((m) => ({ w: m[0], at: m.index ?? 0 }));
  const foreign = (w: string) => (toCyr ? IS_LAT.test(w) : IS_CYR.test(w));
  const native = (w: string) => (toCyr ? IS_CYR.test(w) : /^[A-Za-z'ʻ‘’`ʼ]+$/.test(w));
  // Ёзуви аниқ бўлмаса (асосан бошқа ёзувда бўлса) — тегмаймиз.
  if (words.filter((x) => native(x.w)).length < words.length / 2) return text;
  let out = "";
  let last = 0;
  words.forEach(({ w, at }, i) => {
    const prev = words[i - 1]?.w;
    const next = words[i + 1]?.w;
    const isolated = (!prev || !foreign(prev) || /[A-Z]/.test(prev)) && (!next || !foreign(next));
    const between = text.slice(words[i - 1] ? words[i - 1].at + words[i - 1].w.length : 0, at);
    const nextBetween = next ? text.slice(at + w.length, words[i + 1].at) : "";
    const digitNear = /\d/.test(between) || /\d/.test(nextBetween);
    if (foreign(w) && isolated && !digitNear) {
      out += text.slice(last, at) + (toCyr ? uzLatinWordToCyrillic(w) : uzCyrillicWordToLatin(w));
      last = at + w.length;
    }
  });
  return out + text.slice(last);
}

const isUpperWord = (w: string) => w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase();
const LETTERS_CYR = /[Ѐ-ӿ]/g;
const LETTERS_LAT = /[A-Za-z]/g;

/** Матн асосан қайси ёзувда: кирилл ҳарфлари кўп бўлса "uz", лотин кўп бўлса "oz". */
export function uzScriptOf(text: string): "uz" | "oz" {
  return (text.match(LETTERS_CYR)?.length ?? 0) >= (text.match(LETTERS_LAT)?.length ?? 0) ? "uz" : "oz";
}

/**
 * Ўзбекча кирилл матн → лотин (тўғри имло билан): «Катта қозон, ер» → «Katta qozon, yer».
 * Лотин сўзлар (iPhone, Samsung) ва рақамлар ўзгармайди; катта ҳарфли қисқартмалар катта қолади (ТВ → TV).
 */
export function uzTextToLatin(text: string): string {
  return text.replace(WORD, (w) => {
    if (!IS_CYR.test(w.toLowerCase())) return w;
    const out = uzCyrillicWordToLatin(w);
    return isUpperWord(w) ? out.toUpperCase() : out;
  });
}

/**
 * Ўзбекча лотин матн → кирилл: «Katta qozon, yer» → «Катта қозон, ер».
 * Ўгирилмайди: бренд ва модел номлари — ичида катта ҳарф бор (iPhone), ҳаммаси катта (USB), рақам ёнида
 * (iPhone 13 pro), ўзбек лотин алифбосида йўқ c/w ҳарфли (Nice, Wifi) ва гап ўртасида бош ҳарф билан
 * ёзилган сўзлар (Samsung, Philips).
 */
const MODEL_SUFFIX = /^(pro|max|plus|ultra|mini|lite|se|fe|neo|prime|edge|gb|tb|mb|mah|hz|mp|xl|xs|xr|[a-z])$/;

export function uzTextToCyrillic(text: string): string {
  const words = [...text.matchAll(WORD)].map((m) => ({ w: m[0], at: m.index ?? 0 }));
  let out = "";
  let last = 0;
  words.forEach(({ w, at }, i) => {
    const lower = w.toLowerCase();
    if (!IS_LAT.test(lower)) return;
    const before = text.slice(i ? words[i - 1].at + words[i - 1].w.length : 0, at);
    const after = text.slice(at + w.length, words[i + 1]?.at ?? text.length);
    const sentenceStart = i === 0 || /[.!?\n]\s*$/.test(before);
    const keep =
      /[A-Z]/.test(w.slice(1)) ||
      isUpperWord(w) ||
      // Рақамдан кейин фақат модел қўшимчалари (iPhone 13 pro, 128 GB); «10 litr», «1 kun» — ўзбекча сўз.
      (/\d/.test(before.slice(-2)) && MODEL_SUFFIX.test(lower)) ||
      // Гап бошида ҳам: «Redmi 9 …» — бош ҳарфли сўздан кейин рақам бўлса, бу модел номи.
      (/^\s?\d/.test(after) && w[0] !== lower[0]) ||
      /c(?!h)|w/.test(lower) ||
      (!sentenceStart && w[0] !== lower[0]);
    if (keep) return;
    out += text.slice(last, at) + uzLatinWordToCyrillic(w);
    last = at + w.length;
  });
  return out + text.slice(last);
}
