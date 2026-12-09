import type { Db } from "./db";
import type { Notifier } from "../telegram/notifier";

/** Охирги чиққан APK версияси (масалан, "0.5.0"); топилмаса null. */
export type LatestRelease = () => Promise<string | null>;

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

/** GitHub'даги охирги релиз (тег "v0.5.0" → "0.5.0"). */
export function githubLatest(repo: string, fetchFn: typeof fetch = fetch): LatestRelease {
  return async () => {
    const res = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "obmen-tovar-api" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { tag_name?: unknown; draft?: unknown; prerelease?: unknown } | null;
    if (!data || data.draft || data.prerelease || typeof data.tag_name !== "string") return null;
    const v = data.tag_name.replace(/^v/, "");
    return VERSION.test(v) ? v : null;
  };
}

/**
 * Охирги версияни вақтинча эслаб қолади: GitHub бир IP'га соатига 60 тагача сўровга рухсат беради,
 * илова эса ҳар очилганда сўрайди. Хато бўлса ҳам қисқа вақт эслаб қолинади.
 */
export function cachedLatest(latest: LatestRelease, ttlMs = 15 * 60 * 1000, now = () => Date.now()): LatestRelease {
  let value: Promise<string | null> | null = null;
  let at = 0;
  return () => {
    if (!value || now() - at > ttlMs) {
      at = now();
      value = latest().catch(() => null);
    }
    return value;
  };
}

/** a > b бўлса мусбат, тенг бўлса 0, кичик бўлса манфий. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

export type ReleaseResult =
  | { status: "none" }
  | { status: "already"; version: string }
  | { status: "sending"; version: string; recipients: number };

/**
 * Янги APK чиққанда Telegram'и уланган фойдаланувчиларга «янги иловани юклаб олинг» хабари.
 * Версия GitHub'дан текширилади, шунинг учун сўровни ким юборгани муҳим эмас:
 * ҳақиқий янги релиз бўлмаса ёки бу версия ҳақида аввал хабар кетган бўлса, ҳеч нарса юборилмайди.
 */
export class AppReleaseNotifier {
  /** Охирги юбориш жараёни (тестлар кутиши учун). */
  sending: Promise<void> = Promise.resolve();

  constructor(
    private opts: {
      db: Db;
      notifier: Notifier;
      latest: LatestRelease;
      onError?: (e: unknown) => void;
      /** Хабарлар орасидаги танаффус: Telegram секундига ~30 хабардан кўпини қабул қилмайди. */
      delayMs?: number;
    },
  ) {}

  async notify(): Promise<ReleaseResult> {
    const { db, notifier, onError, delayMs = 60 } = this.opts;
    const version = await this.opts.latest();
    if (!version) return { status: "none" };

    const known = await db.appRelease.findMany({ select: { version: true } });
    if (known.some((r) => compareVersions(r.version, version) >= 0)) return { status: "already", version };
    try {
      await db.appRelease.create({ data: { version } });
    } catch {
      // Бир вақтда келган иккинчи сўров: биринчиси аллақачон юбормоқда.
      return { status: "already", version };
    }

    const users = await db.user.findMany({
      where: { telegramId: { not: null }, notifyTelegram: true, isBlocked: false },
      orderBy: { createdAt: "asc" },
    });
    this.sending = (async () => {
      let sent = 0;
      for (const user of users) {
        try {
          await notifier.send({ type: "app_release", user, version });
          sent++;
        } catch (e) {
          // Ботни блоклаган фойдаланувчи ва ҳ.к.: қолганларига юборишда давом этамиз.
          onError?.(e);
        }
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      }
      await db.appRelease.update({ where: { version }, data: { recipients: sent } }).catch(onError);
    })();
    return { status: "sending", version, recipients: users.length };
  }
}
