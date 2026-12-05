import type { Db } from "../lib/db";
import { blockedUsers } from "../lib/auth";
import { notFound } from "../lib/errors";
import type { NotifyEvent } from "../telegram/notifier";
import { withdrawItems } from "./moderation";

const PHOTO_ID = /\/photos\/([a-f0-9]{32})\.jpg$/;

/**
 * Фойдаланувчи ҳисобини бутунлай ўчиради (Google Play талаби: иловада ва сайтда ўчириш имкони).
 * Аввал эълонлари муомаладан чиқарилади: очиқ таклифлар ёпилади, келишилган алмашувдаги шерикнинг
 * буюми бўшатилади ва унга хабар боради. Кейин ҳисоб ва унга боғлиқ ҳамма нарса (эълонлар, таклифлар,
 * хабарлар, шарҳлар, сараланганлар) базадан ўчади, расмлари ҳам. Мурожаатлар номсиз бўлиб қолади.
 */
export async function deleteAccount(db: Db, userId: string): Promise<NotifyEvent[]> {
  const events = await db.$transaction(async (tx) => {
    const u = await tx.user.findUnique({ where: { id: userId }, include: { items: { select: { id: true, status: true, photos: true } } } });
    if (!u) throw notFound("err.userNotFound");
    const live = u.items.filter((i) => i.status === "ACTIVE" || i.status === "RESERVED").map((i) => i.id);
    const events = await withdrawItems(tx, live, "HIDDEN", userId, userId);
    const photoIds = [...u.items.flatMap((i) => i.photos), u.avatarUrl ?? ""]
      .map((url) => PHOTO_ID.exec(url)?.[1])
      .filter((id): id is string => !!id);
    if (photoIds.length) await tx.photo.deleteMany({ where: { id: { in: photoIds } } });
    await tx.user.delete({ where: { id: userId } });
    return events;
  });
  // Эски токен билан қайта мурожаат қилинса — рад этилади.
  blockedUsers.add(userId);
  return events;
}
