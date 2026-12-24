/** Ҳарф, рақам ёки қўштирноқми. (Hermes'да \p{L} ишламаслиги мумкин, шунинг учун қўлда текширилади.) */
const isWord = (c: string) => c.toLowerCase() !== c.toUpperCase() || /[0-9«“"＋+➤]/.test(c) || (c >= "\u3400" && c <= "\u9fff");

/** «🔄 Алмашув» → «Алмашув»: ёнида 3D белги ёки ранг турган жойда матн бошидаги белги такрорланмасин. */
export function plain(s: string): string {
  const chars = Array.from(s);
  const from = chars.findIndex(isWord);
  return from <= 0 ? s : chars.slice(from).join("");
}
