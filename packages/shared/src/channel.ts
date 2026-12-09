/** Telegram каналимиз пости («Янгиликлар» бўлими). */
export interface ChannelPost {
  id: string;
  text: string;
  /** Telegram entities: ҳаволалар, қалин/курсив ёзувлар (ўринлари UTF-16 да — JS сатрлари билан бир хил). */
  entities: TgEntity[];
  photos: string[];
  /** Расмдан бошқа нарса бор: video | poll | audio | document. */
  media: string | null;
  postedAt: string;
  editedAt: string | null;
  /** Постнинг Telegram'даги манзили (канал @номи бўлса). */
  url: string | null;
}

export interface ChannelPostsPage {
  channel: { username: string; url: string } | null;
  items: ChannelPost[];
  next: string | null;
}

export interface TgEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
}

/** Матн бўлаги: кўринишини белгилайдиган хоссалари билан. */
export interface TextPart {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  /** Босилса очиладиган ҳавола (фақат http/https ёки t.me). */
  href?: string;
}

function safeHref(u: string | undefined): string | undefined {
  if (!u) return undefined;
  const v = /^https?:\/\//i.test(u) ? u : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(u) ? `https://${u}` : null;
  return v ?? undefined;
}

/**
 * Пост матнини Telegram entities бўйича бўлакларга ажратади (бир-бирининг ичидаги белгилар ҳам ишлайди).
 * Ҳар бир белги (UTF-16 бирлик) учун хоссалар йиғилади, кейин бир хиллари бирлаштирилади.
 */
export function tgTextParts(text: string, entities: TgEntity[] = []): TextPart[] {
  if (!text) return [];
  const marks: Omit<TextPart, "text">[] = Array.from({ length: text.length }, () => ({}));
  for (const e of entities) {
    const end = Math.min(text.length, e.offset + e.length);
    if (e.offset < 0 || e.offset >= end) continue;
    const slice = text.slice(e.offset, end);
    let patch: Omit<TextPart, "text"> | null = null;
    switch (e.type) {
      case "bold":
        patch = { bold: true };
        break;
      case "italic":
        patch = { italic: true };
        break;
      case "underline":
        patch = { underline: true };
        break;
      case "strikethrough":
        patch = { strike: true };
        break;
      case "code":
      case "pre":
        patch = { code: true };
        break;
      case "text_link":
        patch = { href: safeHref(e.url) };
        break;
      case "url":
        patch = { href: safeHref(slice) };
        break;
      case "mention":
        patch = { href: `https://t.me/${slice.replace(/^@/, "")}` };
        break;
    }
    if (!patch) continue;
    for (let i = e.offset; i < end; i++) marks[i] = { ...marks[i], ...patch };
  }
  const parts: TextPart[] = [];
  const same = (a: Omit<TextPart, "text">, b: Omit<TextPart, "text">) =>
    a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.strike === b.strike && a.code === b.code && a.href === b.href;
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && same(last, marks[i])) last.text += text[i];
    else parts.push({ ...marks[i], text: text[i] });
  }
  return parts;
}
