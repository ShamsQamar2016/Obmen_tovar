import type { Feedback, User } from "@prisma/client";
import { isLang, translate, type Lang } from "@obmen/shared";
import type { Db } from "../lib/db";
import { escHtml, type Mailer } from "../lib/mail";
import type { NotifyEvent } from "../telegram/notifier";
import { userLang } from "../telegram/texts";

export type FeedbackFull = Feedback & { user: User | null };
export type Delivery = "telegram" | "email" | "none";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function feedbackView(f: FeedbackFull) {
  return {
    id: f.id,
    kind: f.kind,
    text: f.text,
    contact: f.contact,
    status: f.status,
    reply: f.reply,
    repliedAt: f.repliedAt?.toISOString() ?? null,
    createdAt: f.createdAt.toISOString(),
    user: f.user
      ? {
          id: f.user.id,
          name: f.user.name,
          telegramUsername: f.user.telegramUsername,
          telegramLinked: f.user.telegramId !== null,
          email: f.user.email,
          phone: f.user.phone,
        }
      : null,
  };
}

function replyMail(lang: Lang, name: string | null, question: string, reply: string) {
  const subject = translate(lang, "mail.feedbackSubject");
  const q = question.length > 500 ? `${question.slice(0, 500)}…` : question;
  const text = translate(lang, "mail.feedbackBody", { name: name ? `, ${name}` : "", question: q, reply });
  return { subject, text, html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${escHtml(text).replace(/\n/g, "<br>")}</div>` };
}

/**
 * Админ жавоби: сақланади ва мурожаат «ҳал қилинган» бўлади.
 * Етказиш: Telegram уланган бўлса — ботга; бўлмаса почтага (ҳисобдаги ёки алоқа сифатида ёзилган); иккаласи ҳам йўқ — "none".
 */
export async function replyToFeedback(
  db: Db,
  mailer: Mailer,
  emit: (events: NotifyEvent[]) => void,
  id: string,
  text: string,
): Promise<{ feedback: FeedbackFull; delivered: Delivery } | null> {
  const exists = await db.feedback.findUnique({ where: { id } });
  if (!exists) return null;
  const f = await db.feedback.update({
    where: { id },
    data: { reply: text, repliedAt: new Date(), status: "RESOLVED" },
    include: { user: true },
  });
  if (f.user?.telegramId) {
    emit([{ type: "feedback_reply", user: f.user, feedback: f }]);
    return { feedback: f, delivered: "telegram" };
  }
  const email = f.user?.email ?? (f.contact && EMAIL_RE.test(f.contact) ? f.contact : null);
  if (email && mailer.enabled) {
    const lang = f.user ? userLang(f.user) : isLang(f.lang) ? f.lang : "uz";
    await mailer.send({ to: email, ...replyMail(lang, f.user?.name ?? null, f.text, text) });
    return { feedback: f, delivered: "email" };
  }
  return { feedback: f, delivered: "none" };
}
