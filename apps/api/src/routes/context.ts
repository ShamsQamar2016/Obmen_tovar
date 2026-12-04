import type { Config } from "../config";
import type { Db } from "../lib/db";
import type { Mailer } from "../lib/mail";
import type { Serializer } from "../lib/serialize";
import type { Storage } from "../lib/storage";
import type { GoogleVerifier } from "../services/google";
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
}
