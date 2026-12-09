import { toLatin } from "../lib/translit";

/*
 * «Ўхшаш эълонлар»: эълон саҳифасининг пастида. Сарлавҳалардаги сўзлар (асл матн ва барча таржималар,
 * кирилл/лотин фарқсиз) солиштирилади, кейин тоифа, ҳудуд ва янгилиги ҳисобга олинади.
 */

/** Сўз ўзаги: кўплик қўшимчаси ва охирги унлилар олиб ташланади, биринчи 5 ҳарф (шина/шины/shinalar/tires). */
function stem(w: string): string {
  let s = w.replace(/(lari|lar|ler)$/, "");
  if (s.length > 4) s = s.replace(/s$/, "");
  s = s.replace(/[aeiouy]+$/, "");
  return (s.length >= 3 ? s : w).slice(0, 5);
}

/** Ҳеч нарсани англатмайдиган сўзлар (бир неча тилда). */
const STOP = new Set(
  [
    "va", "bilan", "uchun", "yangi", "eski", "sotiladi", "almashaman", "almashtiraman", "holatda", "yaxshi", "zor",
    "dlya", "novyy", "novaya", "novoe", "obmen", "prodam", "the", "and", "with", "for", "new", "used", "good", "sale",
  ].map((w) => stem(w)),
);

/** Сўз ўзаклари: лотинга ўгирилган, кичик ҳарфли, биринчи 5 ҳарфи (шина/shina/шины → shin). */
export function stems(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of toLatin(text).replace(/['ʻ‘’`ʼ]/g, "").split(/[^\p{L}\p{N}]+/u)) {
    if (raw.length < 3 || /^\d+$/.test(raw)) continue;
    const s = stem(raw);
    if (!STOP.has(s)) out.add(s);
  }
  return out;
}

export interface SimilarCandidate {
  id: string;
  title: string;
  category: string;
  city: string;
  createdAt: Date;
  translations: unknown;
}

/** Эълон сарлавҳаси ва унинг ҳамма тилдаги таржималари. */
export function titleStems(i: { title: string; translations: unknown }): Set<string> {
  const titles = [i.title];
  if (i.translations && typeof i.translations === "object") {
    for (const t of Object.values(i.translations as Record<string, { title?: unknown }>)) {
      if (typeof t?.title === "string") titles.push(t.title);
    }
  }
  return stems(titles.join(" "));
}

/** Номзодларни ўхшашлиги бўйича саралайди: тоифаси бошқа ва умумий сўзи йўқлари тушиб қолади. */
export function rankSimilar<T extends SimilarCandidate>(item: SimilarCandidate, candidates: T[], limit: number, now = Date.now()): T[] {
  const mine = titleStems(item);
  const scored = candidates.map((c) => {
    let common = 0;
    for (const s of titleStems(c)) if (mine.has(s)) common++;
    const sameCat = c.category === item.category;
    const ageDays = (now - c.createdAt.getTime()) / 86_400_000;
    const score = common * 3 + (sameCat ? 2 : 0) + (c.city === item.city ? 0.5 : 0) + Math.max(0, 0.5 - ageDays / 60);
    return { c, score, relevant: sameCat || common > 0 };
  });
  return scored
    .filter((x) => x.relevant)
    .sort((a, b) => b.score - a.score || b.c.createdAt.getTime() - a.c.createdAt.getTime())
    .slice(0, limit)
    .map((x) => x.c);
}
