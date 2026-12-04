/**
 * Намуна маълумотлар: бир нечта фойдаланувчи, буюмлар ва «қизил скрепка» занжири.
 * Ишлатиш: npm run db:seed  (эҳтиёт бўлинг: мавжуд маълумотлар ўчирилади)
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const CHAIN = [
  ["Қизил скрепка", "other"],
  ["Балиқ шаклидаги ручка", "other"],
  ["Қўлда ясалган эшик дастаси", "home"],
  ["Туристик газ плитаси", "sport"],
  ["Электр генератор", "tools"],
  ["Зиёфат тўплами", "hobby"],
  ["Снегоход", "transport"],
  ["Икки кишилик саёҳат йўлланмаси", "other"],
  ["Эски микроавтобус", "transport"],
  ["Студияда альбом ёзиш шартномаси", "hobby"],
  ["Бир йиллик ижара", "home"],
  ["Машҳур рок-мусиқачи билан кечки овқат", "hobby"],
  ["Коллекцион қор шари", "hobby"],
  ["Фильмда роль", "hobby"],
  ["Икки қаватли уй", "home"],
] as const;

async function main() {
  await db.$executeRawUnsafe('TRUNCATE "Message", "Trade", "Offer", "Item", "LoginToken", "User" CASCADE');

  const kyle = await db.user.create({ data: { name: "Кайл", city: "tashkent_city", bio: "Битта скрепкадан бошлаганман 📎" } });
  const partners = await Promise.all(
    ["Азиз", "Дилноза", "Бобур", "Малика", "Сардор", "Нодира", "Жамшид"].map((name, i) =>
      db.user.create({ data: { name, city: ["tashkent_city", "samarkand", "andijan", "bukhara", "fergana", "namangan", "khorezm"][i] } }),
    ),
  );

  // Занжир: Кайл ҳар сафар қўлидаги буюмни кейингисига алмаштиради.
  const start = new Date(Date.now() - 365 * 24 * 3600 * 1000);
  let current = await db.item.create({
    data: { ownerId: kyle.id, title: CHAIN[0][0], category: CHAIN[0][1], city: "tashkent_city", description: "Оддий қизил скрепка", status: "HIDDEN" },
  });
  for (let i = 1; i < CHAIN.length; i++) {
    const partner = partners[i % partners.length];
    const next = await db.item.create({
      data: { ownerId: partner.id, title: CHAIN[i][0], category: CHAIN[i][1], city: partner.city!, description: "", status: "HIDDEN" },
    });
    const at = new Date(start.getTime() + i * 25 * 24 * 3600 * 1000);
    const offer = await db.offer.create({
      data: {
        targetItemId: next.id,
        offeredItemId: current.id,
        fromUserId: kyle.id,
        toUserId: partner.id,
        status: "COMPLETED",
        fromConfirmed: true,
        toConfirmed: true,
        createdAt: at,
      },
    });
    await db.trade.create({
      data: { offerId: offer.id, userAId: kyle.id, userBId: partner.id, itemAId: current.id, itemBId: next.id, createdAt: at },
    });
    await db.item.update({ where: { id: current.id }, data: { ownerId: partner.id } });
    await db.item.update({ where: { id: next.id }, data: { ownerId: kyle.id } });
    current = next;
  }

  const listings: [number, string, string, string, string][] = [
    [0, "iPhone 12, 128 GB", "phones", "Ноутбук ёки планшет", "Яхши ҳолатда, батарея 85%. Қути ва зарядкаси бор."],
    [1, "Тоғ велосипеди Stels", "sport", "Электр самокат", "26 дюйм, 21 тезлик. 2 йил ишлатилган."],
    [2, "Болалар аравачаси", "kids", "Болалар кийими ёки ўйинчоқлар", "Қишки ва ёзги блоклари бор."],
    [3, "Тикув машинаси Janome", "home", "Таклифларни кўриб чиқаман", "Деярли ишлатилмаган."],
    [4, "PlayStation 4 + 2 жойстик", "electronics", "Смартфон", "5 та диск совға."],
    [5, "Китоблар тўплами (30 дона)", "books", "Ҳар қандай қизиқ нарса", "Ўзбек ва жаҳон адабиёти."],
    [6, "Перфоратор Bosch", "tools", "Шуруповёрт + пул", "Кейсда, ҳамма насадкалари билан."],
    [0, "Чарм куртка, L ўлчам", "clothes", "Кроссовка 43", "Бир марта кийилган."],
  ];
  for (const [p, title, category, wants, description] of listings) {
    await db.item.create({
      data: { ownerId: partners[p].id, title, category, wants, description, city: partners[p].city! },
    });
  }
  console.log(`✅ Тайёр: ${partners.length + 1} фойдаланувчи, ${CHAIN.length - 1} алмашувли занжир, ${listings.length} эълон.`);
}

main().finally(() => db.$disconnect());
