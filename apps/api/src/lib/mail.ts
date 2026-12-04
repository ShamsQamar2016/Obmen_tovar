/*
 * Почта юбориш (Resend орқали). RESEND_API_KEY ва MAIL_FROM берилмаса — ўчиқ:
 * паролни тиклаш ҳаволаси унда фақат Telegram орқали боради.
 */

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  readonly enabled: boolean;
  send(m: MailMessage): Promise<void>;
}

export function resendMailer(apiKey: string, from: string, fetchFn: typeof fetch = fetch): Mailer {
  return {
    enabled: true,
    async send(m) {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Resend ${res.status}: ${body.slice(0, 200)}`);
      }
    },
  };
}

export const noMailer: Mailer = {
  enabled: false,
  async send() {
    /* почта уланмаган */
  },
};

/** Тестлар учун: юборилган хатларни эслаб қолади. */
export class MemoryMailer implements Mailer {
  readonly enabled = true;
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
  clear() {
    this.sent = [];
  }
}

export const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
