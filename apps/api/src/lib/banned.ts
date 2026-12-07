/**
 * Тақиқланган эълонлар учун тез текширув: номи/тавсифи бўйича, жойлашдан олдин, ҳамма учун (админлар ҳам).
 * Расмдан ёки бошқача ёзилганини AI текшируви ушлайди.
 * Матнда «рухсат этилган» сўз бўлса (жонивор учун озуқа, кофе капсуласи, косметика…), тез текширув тегмайди —
 * қарорни AI қилади.
 */

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’`]/g, "'");
const esc = (s: string) => norm(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const prefix = (list: string[]) => list.map((s) => new RegExp(`(^|[^\\p{L}'])${esc(s)}`, "u"));
const whole = (list: string[]) => list.map((s) => new RegExp(`(^|[^\\p{L}'])${esc(s)}($|[^\\p{L}'])`, "u"));

function matcher(stems: string[], words: string[], allowed: string[]) {
  const hit = [...prefix(stems), ...whole(words)];
  const ok = prefix(allowed);
  return (...texts: (string | null | undefined)[]) => {
    const all = norm(texts.filter(Boolean).join(" \n "));
    return hit.some((p) => p.test(all)) && !ok.some((p) => p.test(all));
  };
}

// ── Тирик жониворлар ──
// Сўз бошидан қидирилади: «мушук» → «мушукча», «мушуги».
const STEMS = [
  // ўзбек (кирилл)
  "мушук", "мушуг", "кучук", "кучуг", "товуқ", "товуғ", "хўроз", "жўжа", "сигир", "бузоқ", "хўкиз", "эчки", "улоқ",
  "қўзичоқ", "қўчқор", "қуён", "тўтиқуш", "кабутар", "каптар", "бедана", "ўрдак", "ғоз", "курка", "эшак", "ҳамстер",
  // ўзбек (лотин)
  "mushuk", "mushug", "kuchuk", "kuchug", "tovuq", "tovug'", "xo'roz", "jo'ja", "sigir", "buzoq", "xo'kiz", "echki",
  "qo'zichoq", "qo'chqor", "quyon", "to'tiqush", "kabutar", "kaptar", "bedana", "o'rdak", "g'oz", "eshak", "hamster",
  // рус
  "кошк", "кошеч", "котён", "котен", "котят", "собак", "щен", "попуга", "хомяк", "хомяч", "кролик", "крольч",
  "морская свинка", "морскую свинку", "черепах", "цыпл", "петух", "курица", "корова", "телён", "телен", "козёл", "козл",
  "баран", "ягн", "ягён", "лошад", "жеребён", "жеребен", "канарейк", "волнистый", "рыбки",
  // инглиз
  "kitten", "pupp", "parrot", "budgie", "rabbit", "bunny", "guinea pig", "rooster", "tortoise",
];
// Фақат бутун сўз (қисқа ёки кўп маъноли).
const WORDS = [
  "ит", "итим", "итни", "итлар", "итча", "it'", "кот", "кота", "коты", "котик", "пёс", "пес", "куры", "коза", "козу",
  "cat", "cats", "dog", "dogs", "hen", "hens", "cow", "goat", "sheep", "lamb", "horse", "pony", "turtle",
];
// Жонивор эмас, у учун нарса ёки маҳсулот.
const ALLOWED = [
  "озуқа", "озиқ", "ем", "корм", "қафас", "клетк", "аквариум", "ўйинчоқ", "ўйинчоғ", "игрушк", "ошейник", "бўйинбоғ",
  "поводок", "лоток", "тувак", "уйча", "домик", "переноск", "когтеточк", "миск", "коса", "кийим", "одежд", "шампун",
  "наполнител", "юмшоқ", "мягк", "статуэт", "фигур", "картин", "расми", "сувенир", "магнит", "кружк", "футболк",
  "сут", "молок", "гўшт", "мяс", "тухум", "яйц", "дори", "заҳар", "яд", "витамин",
  "ozuqa", "ozuq", "yem", "qafas", "akvarium", "o'yinchoq", "o'yinchog'", "bo'yinbog'", "uycha", "kiyim", "yumshoq",
  "sut", "go'sht", "tuxum", "dori", "zahar", "rasmi",
  "toy", "food", "cage", "leash", "collar", "carrier", "bowl", "plush", "figurine", "poster", "milk", "meat", "egg",
];

/** Тирик жонивор (уй ҳайвони, мол, парранда…). Улар учун нарсалар ва ҳайвон маҳсулотлари рухсат. */
export const looksLikeLiveAnimal = matcher(STEMS, WORDS, ALLOWED);

// ── Дори-дармон, витамин ва БАД ──
const MED_STEMS = [
  "дори-дармон", "таблетка", "таблетк", "капсула", "капсул", "витамин", "биологик фаол", "лекарств", "медикамент",
  "препарат", "антибиотик", "ампул", "суппозитор", "биологически активн", "биодобавк", "пищевая добавк", "пищевые добавк",
  "dori-darmon", "tabletka", "kapsula", "vitamin", "biologik faol", "antibiotik", "ampula",
  "medicine", "medication", "antibiotic", "supplement", "capsule",
];
const MED_WORDS = [
  "дори", "дорилар", "дорини", "дориси", "дорилари", "дориларни", "dori", "dorilar", "dorini", "dorisi",
  "бад", "бады", "бадлар", "мазь", "укол", "уколлар", "омега-3", "omega-3", "pill", "pills", "tablets",
];
const MED_ALLOWED = [
  // Кофе капсулалари, идиш/кир ювиш таблеткалари, косметика ва тиббий асбоблар — дори эмас.
  "кофе", "қаҳва", "qahva", "coffee", "nespresso", "dolce gusto", "капсуломат", "кофемашин",
  "посудомо", "идиш ювиш", "кир ювиш", "стирк", "dishwasher", "idish yuvish", "kir yuvish", "унитаз", "туалет",
  "крем", "сыворотк", "шампун", "косметик", "лосьон", "маска", "кондиционер", "krem", "shampun", "kosmetik", "cream",
  "serum", "shampoo", "cosmetic",
];
/** Дори, витамин, БАД (рецептли ёки рецептсиз). Тиббий асбоб ва косметика рухсат. */
export const looksLikeMedicine = matcher(MED_STEMS, MED_WORDS, MED_ALLOWED);
