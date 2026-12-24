"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/**
 * «🔔 Янгиси чиқса хабар бер»: жорий қидирувни сақлайди — мос янги эълон чиқса, Telegram'да хабар келади.
 * Кирмаган одамни кириш саҳифасига юборади.
 */
export function AlertButton({ q, category, cities, free, kind = "" }: { q: string; category: string; cities: string[]; free: boolean; kind?: "" | "swap" | "sale" | "rent" }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const key = `${q}|${category}|${cities.join()}|${free}|${kind}`;
  const [savedKey, setSavedKey] = useState("");
  const saved = state === "saved" && savedKey === key;

  async function save() {
    if (!user) return router.push(`/login?next=${encodeURIComponent(path || "/")}`);
    setState("saving");
    setError(null);
    try {
      await api.saveSearch({ q, category: category || null, cities, free, kind: kind || null });
      setSavedKey(key);
      setState("saved");
    } catch (e) {
      setState("idle");
      setError(e instanceof Error ? e.message : t("common.error"));
    }
  }

  return (
    <div className="mb-6 text-sm">
      {saved ? (
        <p className="rounded-2xl bg-white px-4 py-3">
          {t("alerts.saved")}{" "}
          {user && !user.telegramLinked && (
            <Link href="/profile" className="font-semibold underline">{t("alerts.needTelegram")}</Link>
          )}{" "}
          <Link href="/searches" className="font-semibold underline">{t("alerts.myLink")}</Link>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={save} disabled={state === "saving"} className="btn-ghost !border-0 !py-2.5">
            <Icon name="bell" className="h-5 w-5" /> {t("alerts.button")}
          </button>
          {error && <span className="text-red-700">{error}</span>}
        </div>
      )}
    </div>
  );
}
