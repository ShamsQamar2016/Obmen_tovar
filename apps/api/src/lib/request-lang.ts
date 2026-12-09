import { AsyncLocalStorage } from "node:async_hooks";
import type { Lang } from "@obmen/shared";

/**
 * Жорий сўров тили (Accept-Language). Сериализатор эълон таржимасини шу тилда қўшади,
 * шунинг учун ҳар бир маршрутга тилни алоҳида узатиш шарт эмас.
 */
const store = new AsyncLocalStorage<Lang>();

export const requestLang = {
  run: <T>(lang: Lang, fn: () => T): T => store.run(lang, fn),
  current: (): Lang | null => store.getStore() ?? null,
};
