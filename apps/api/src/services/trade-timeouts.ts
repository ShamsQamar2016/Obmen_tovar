import { AUTO_COMPLETE_DAYS } from "@obmen/shared";
import type { Db } from "../lib/db";
import { offerInclude } from "../lib/serialize";
import type { NotifyEvent } from "../telegram/notifier";
import { completeTrade } from "./offers";

const DAY = 86_400_000;
/** Бир томон тасдиқлагач, иккинчисига эслатмалар (биринчи тасдиқдан неча кун ўтиб). */
export const CONFIRM_REMINDER_DAYS = [...new Set([1, AUTO_COMPLETE_DAYS - 1])].filter((d) => d > 0 && d < AUTO_COMPLETE_DAYS);
/** Ҳеч ким тасдиқламаган келишувлар: иккала томонга «алмашув бўлдими?» (қабулдан неча кун ўтиб). */
export const IDLE_REMINDER_DAYS = [3, 10];
/** Эслатмалар орасидаги энг кам вақт: сервер узоқ тўхтаб қолса ҳам, бирданига бир неча хабар кетмасин. */
const MIN_GAP = 20 * 60 * 60 * 1000;

/**
 * Осилиб қолган келишувларни кузатади (сервер ҳар ярим соатда чақиради):
 * - бир томон тасдиқлаб, иккинчиси AUTO_COMPLETE_DAYS кун жим турса — алмашув ўзи якунланади;
 * - ундан олдин жим турган томонга эслатмалар боради;
 * - ҳеч ким тасдиқламаса — иккала томонга эслатма (ўзи якунланмайди).
 * Ўзи якунлашдан олдин камида битта эслатма кетган ва ундан бери бир кун ўтган бўлиши шарт.
 */
export async function processTradeTimeouts(db: Db, now = new Date()): Promise<NotifyEvent[]> {
  const events: NotifyEvent[] = [];
  const open = await db.offer.findMany({ where: { status: "ACCEPTED" }, include: offerInclude });
  const t = now.getTime();
  const gapOk = (at: Date | null) => !at || t - at.getTime() >= MIN_GAP;

  for (const o of open) {
    const oneSide = o.fromConfirmed !== o.toConfirmed;
    if (oneSide && o.firstConfirmedAt) {
      const deadline = new Date(o.firstConfirmedAt.getTime() + AUTO_COMPLETE_DAYS * DAY);
      if (t >= deadline.getTime() && o.reminders >= 1 && gapOk(o.remindedAt)) {
        const done = await db.$transaction(async (tx) => {
          // Шу орада ҳеч нарса ўзгармаган бўлсагина (бекор қилинмаган, иккинчиси ҳам тасдиқламаган).
          const claim = await tx.offer.updateMany({
            where: { id: o.id, status: "ACCEPTED", fromConfirmed: o.fromConfirmed, toConfirmed: o.toConfirmed, firstConfirmedAt: o.firstConfirmedAt },
            data: { reminders: o.reminders },
          });
          return claim.count === 1 ? completeTrade(tx, o) : null;
        });
        if (done) events.push({ type: "trade_completed", offer: done, auto: true });
        continue;
      }
      const due = CONFIRM_REMINDER_DAYS[o.reminders];
      if (due !== undefined && t >= o.firstConfirmedAt.getTime() + due * DAY && gapOk(o.remindedAt) && (await claimReminder(db, o.id, o.reminders, now))) {
        events.push({ type: "trade_reminder", offer: o, to: o.fromConfirmed ? o.toUser : o.fromUser, mode: "confirm", deadline });
      }
    } else if (!o.fromConfirmed && !o.toConfirmed) {
      const since = (o.acceptedAt ?? o.updatedAt).getTime();
      const due = IDLE_REMINDER_DAYS[o.reminders];
      if (due !== undefined && t >= since + due * DAY && gapOk(o.remindedAt) && (await claimReminder(db, o.id, o.reminders, now))) {
        for (const to of [o.fromUser, o.toUser]) events.push({ type: "trade_reminder", offer: o, to, mode: "idle", deadline: null });
      }
    }
  }
  return events;
}

/** Эслатмани «юборилди» деб белгилайди; бир вақтда икки марта юборилмаслиги учун. */
async function claimReminder(db: Db, id: string, reminders: number, now: Date) {
  const r = await db.offer.updateMany({ where: { id, status: "ACCEPTED", reminders }, data: { reminders: reminders + 1, remindedAt: now } });
  return r.count === 1;
}
