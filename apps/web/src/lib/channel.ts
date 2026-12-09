"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

let cached: Promise<string | null> | null = null;

/** Telegram каналимизнинг @сиз номи (созланмаган бўлса null). Сервердан бир марта олинади. */
export function useTelegramChannel(): string | null {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    cached ??= api
      .config()
      .then((c) => c.telegramChannel ?? null)
      .catch(() => {
        cached = null;
        return null;
      });
    let alive = true;
    void cached.then((n) => alive && setName(n));
    return () => {
      alive = false;
    };
  }, []);
  return name;
}

export const channelUrl = (name: string) => `https://t.me/${name}`;
