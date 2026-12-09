import type { Config } from "../config";
import type { AppReleaseNotifier, LatestRelease } from "../lib/app-release";
import type { Db } from "../lib/db";
import type { IndexNow } from "../lib/indexnow";
import type { Mailer } from "../lib/mail";
import type { Serializer } from "../lib/serialize";
import type { Storage } from "../lib/storage";
import type { GoogleVerifier } from "../services/google";
import type { AiClient } from "../services/ai";
import type { AiModeration } from "../services/ai-moderation";
import type { ItemTranslator } from "../services/translator";
import type { Notifier, NotifyEvent } from "../telegram/notifier";

export interface Ctx {
  db: Db;
  cfg: Config;
  ser: Serializer;
  storage: Storage;
  /** null — Google орқали кириш созланмаган. */
  googleVerify: GoogleVerifier | null;
  notifier: Notifier;
  /** Почта юбориш (уланмаган бўлса enabled=false). */
  mailer: Mailer;
  emit: (events: NotifyEvent[]) => void;
  /** Claude (null — ANTHROPIC_API_KEY берилмаган). */
  ai: AiClient | null;
  /** Янги эълонларни фонда AI билан текшириш. */
  aiModeration: AiModeration;
  /** Эълон матнини фонда барча тилларга таржима қилиш. */
  translator: ItemTranslator;
  /** Bing ва Яндексга янги/ўзгарган эълонлар ҳақида хабар (ўчиқ бўлса — ҳеч нарса қилмайди). */
  indexNow: IndexNow;
  /** Янги APK чиққанда Telegram'да «янги иловани юклаб олинг» хабари. */
  appRelease: AppReleaseNotifier;
  /** Охирги чиққан APK версияси (кешланган). */
  latestApk: LatestRelease;
}
