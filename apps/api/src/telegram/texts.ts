import { formatSum } from "@obmen/shared";
import type { User } from "@prisma/client";
import type { FullOffer } from "./notifier";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function q(s: string): string {
  return `«${esc(s)}»`;
}

export function who(u: User): string {
  return u.telegramUsername ? `${esc(u.name)} (@${esc(u.telegramUsername)})` : esc(u.name);
}

/** Пул қўшимчаси ҳақидаги қатор (агар бўлса). */
export function cashLine(o: FullOffer): string {
  if (!o.cashTopUp) return "";
  return o.cashTopUp > 0
    ? `\n💰 ${esc(o.fromUser.name)} устига <b>${formatSum(o.cashTopUp)}</b> қўшади`
    : `\n💰 ${esc(o.fromUser.name)} сиздан устига <b>${formatSum(-o.cashTopUp)}</b> сўрайди`;
}

export const WELCOME = (name: string) =>
  `Ассалому алайкум, <b>${esc(name)}</b>! 👋\n\n` +
  `Бу <b>Obmen Tovar</b> боти — пулсиз, буюмни буюмга алмашиш платформаси.\n\n` +
  `Бир канадалик йигит битта қизил скрепкани 14 марта алмаштириб, охирида уйга эга бўлган. ` +
  `Сиз ҳам ўз занжирингизни бошланг! 📎➡️🏠\n\n` +
  `Бу ерга сизга келган таклифлар, жавоблар ва хабарлар келиб туради. ` +
  `Таклифларни шу ернинг ўзида қабул ёки рад этишингиз мумкин.\n\n` +
  `/offers — менга келган таклифлар\n/help — ёрдам`;

export const HELP =
  `<b>Қандай ишлайди?</b>\n\n` +
  `1️⃣ Сайт ёки иловада буюмингизни жойланг ва нимага алмашмоқчи эканингизни ёзинг.\n` +
  `2️⃣ Бошқаларнинг буюмларига ўз буюмингизни таклиф қилинг.\n` +
  `3️⃣ Таклиф келса, шу бот орқали хабар оласиз ва «✅ Қабул қилиш» ёки «❌ Рад этиш» тугмасини босасиз.\n` +
  `4️⃣ Учрашиб, буюмларни алмашинг ва иккалангиз «Алмашув бўлди» деб тасдиқланг.\n` +
  `5️⃣ Олган буюмингизни яна алмаштиринг — занжирингиз ўсиб бораверади!\n\n` +
  `/offers — менга келган таклифлар\n/notify — хабарномаларни ёқиш/ўчириш`;
