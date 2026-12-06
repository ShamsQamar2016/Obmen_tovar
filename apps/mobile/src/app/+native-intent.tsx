import { incomingAppPath } from "@obmen/shared";

/**
 * Иловани очган ҳавола (Android App Links): https://almashaman.uz/items/… → илованинг ўша экрани.
 * Telegram'даги «Иловада очиш» (/open?to=…) ҳам шу ерда ўз экранига йўналтирилади.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return incomingAppPath(path);
  } catch {
    return "/";
  }
}
