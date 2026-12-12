/**
 * Ёзишмадаги фирибгарлик белгилари: олдиндан тўлов, карта рақами, SMS код ёки бегона сайтга ҳавола.
 * Хабар юборилаверади — фақат суҳбатдошга огоҳлантириш кўрсатилади (сайт, илова ва Telegram'да).
 * Оддий қоидалар: AI шарт эмас, ҳамма жойда бир хил ва бепул ишлайди.
 */
export type RiskKind = "prepay" | "card" | "code" | "link";

/** Хавфсиз манзиллар: ўзимизники ва Telegram профиллари (одамлар бир-бирига t.me/... юборади). */
const OWN_HOSTS = ["almashaman.uz", "obmen-tovar-web.onrender.com", "t.me/"];

const PREPAY = [
  // ўзбекча (кирилл ва лотин)
  "олдиндан пул", "олдиндан тўл", "oldindan pul", "oldindan to'l", "oldindan tol", "закалат", "zakalat", "аванс", "avans", "пул ташла", "pul tashla", "пул ўтказ", "pul o'tkaz", "pul otkaz",
  "картага", "kartaga", "картамга", "kartamga",
  // русча
  "предоплат", "задаток", "задатк", "переведите", "переведи ", "перекиньте", "перекинь ", "скиньте деньги", "скинь деньги", "на карту",
  // тўлов иловалари
  "payme", "click.uz", "paynet",
];

const CODE = [
  "смс код", "sms код", "sms kod", "смс-код", "sms-код", "kodni ayt", "кодни айт", "kodni yubor", "кодни юбор", "кодни ёз", "kodni yoz",
  "код из смс", "код из sms", "пришёл код", "пришел код", "скажите код", "назовите код", "код подтверждения",
];

/** 16 рақам (бўшлиқ ёки чизиқча билан ҳам) — банк картаси. */
const CARD_RE = /(?<!\d)(?:\d[ -]?){15}\d(?!\d)/;
/** Ҳавола: http(s)://, www. ёки домен (.uz, .com, .ru ...). */
const LINK_RE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:uz|com|ru|net|org|me|io|xyz|site|online|top|info|click|link)\b(?:\/\S*)?/gi;

export function riskSignals(text: string | null | undefined): RiskKind[] {
  if (!text) return [];
  const low = text.toLowerCase().replace(/[ʻ‘’`]/g, "'");
  const out: RiskKind[] = [];
  if (PREPAY.some((w) => low.includes(w))) out.push("prepay");
  if (CARD_RE.test(low)) out.push("card");
  if (CODE.some((w) => low.includes(w))) out.push("code");
  const links = low.match(LINK_RE) ?? [];
  if (links.some((l) => !OWN_HOSTS.some((h) => l.includes(h)))) out.push("link");
  return out;
}

export function isRisky(text: string | null | undefined): boolean {
  return riskSignals(text).length > 0;
}
