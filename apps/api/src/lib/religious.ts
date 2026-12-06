/**
 * Диний адабиёт эълонлари админ рухсатидан кейин чиқади. Бу ерда — номи/тавсифи бўйича тез текширув
 * (ўзбек кирилл ва лотин, рус, инглиз). Расмдан ёки бошқача ёзилганини AI текшируви ушлайди.
 * Сўз бошидан қидирилади: «қуръон» → «Қуръони карим», «Quran», «Коран».
 * Исм ёки бошқа маънога эга сўзлар (Ислом, Ёсин, суннат тўй) атайлаб киритилмаган.
 */
const STEMS = [
  // Ислом
  "қуръон", "куръон", "қурьон", "қуран", "quron", "qur'on", "quran", "qur'an", "koran", "коран",
  "мусҳаф", "мусхаф", "mushaf", "ҳадис", "хадис", "hadis", "hadith", "тафсир", "tafsir", "tafseer", "фиқҳ", "фикх", "fiqh", "fiqx",
  "ақида", "акида", "aqida", "aqoid", "ақоид", "сийрат", "siyrat", "seerah", "дуолар", "duolar", "дуо китоб", "duo kitob",
  "намоз китоб", "namoz kitob", "молитвослов", "молитвенник",
  // Христианлик, яҳудийлик ва бошқалар
  "библия", "bible", "injil", "инжил", "евангели", "gospel", "таврот", "tavrot", "torah", "talmud", "талмуд",
  "псалтир", "псалтыр", "psalter", "забур", "zabur", "катехизис", "catechism",
  // Умумий
  "диний китоб", "diniy kitob", "диний адабиёт", "diniy adabiyot", "религиозн", "religious book", "religious literature",
  "муқаддас китоб", "muqaddas kitob", "священное писание", "holy book", "scripture",
];

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’`]/g, "'");
const PATTERNS = STEMS.map((s) => new RegExp(`(^|[^\\p{L}])${norm(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u"));

export function looksReligious(...texts: (string | null | undefined)[]): boolean {
  const all = norm(texts.filter(Boolean).join(" \n "));
  return PATTERNS.some((p) => p.test(all));
}
