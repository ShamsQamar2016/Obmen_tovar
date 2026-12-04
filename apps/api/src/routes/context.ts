import type { Config } from "../config";
import type { Db } from "../lib/db";
import type { Serializer } from "../lib/serialize";
import type { Storage } from "../lib/storage";
import type { Notifier, NotifyEvent } from "../telegram/notifier";

export interface Ctx {
  db: Db;
  cfg: Config;
  ser: Serializer;
  storage: Storage;
  notifier: Notifier;
  emit: (events: NotifyEvent[]) => void;
}
