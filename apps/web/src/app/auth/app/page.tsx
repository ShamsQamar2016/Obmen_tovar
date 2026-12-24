"use client";

import { Icon } from "@/components/Icon";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/**
 * Иловага сайт орқали кириш (Google ёки почта).
 * Илова шу саҳифани ўз токени билан очади (?t=...). Фойдаланувчи сайтга киради ва
 * «Иловага кириш» ни босади — токен шу ҳисоб билан тасдиқланади, илова эса уни кутиб туриб киради.
 */
function AppLoginInner() {
  const token = useSearchParams().get("t") ?? "";
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<"ask" | "busy" | "done" | "failed">("ask");
  const valid = /^[a-f0-9]{16,64}$/.test(token);
  const back = `/auth/app?t=${token}`;

  // Сайтга кирилмаган бўлса — кириш саҳифасига, у ердан шу ерга қайтамиз.
  useEffect(() => {
    if (valid && !loading && !user) router.replace(`/login?next=${encodeURIComponent(back)}`);
  }, [valid, loading, user, router, back]);

  async function confirm() {
    setState("busy");
    try {
      const r = await api.appLoginConfirm(token);
      setState(r.status === "ok" || r.status === "already" ? "done" : "failed");
    } catch {
      setState("failed");
    }
  }

  if (!valid || state === "failed") {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <div className="text-4xl">⌛</div>
        <p className="mt-3 text-stone-700">{valid ? t("appLogin.expired") : t("appLogin.noToken")}</p>
      </div>
    );
  }
  if (loading || !user) {
    return (
      <div className="py-16 text-center">
        <Spinner />
      </div>
    );
  }
  if (state === "done") {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <Icon name="check" className="mx-auto h-12 w-12 text-brand" />
        <p className="mt-3 text-lg font-semibold text-stone-800">{t("appLogin.done")}</p>
        <a href="obmentovar://" className="btn-primary mt-5">{t("appLogin.openApp")}</a>
      </div>
    );
  }
  return (
    <div className="card mx-auto max-w-md p-6 text-center">
      <Icon name="phone" className="mx-auto h-12 w-12" />
      <h1 className="mt-3 text-xl font-bold">{t("appLogin.title")}</h1>
      <p className="mt-2 text-stone-700">{t("appLogin.as", { name: user.name })}</p>
      <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("appLogin.warn")}</p>
      <button type="button" className="btn-primary mt-5 w-full" onClick={() => void confirm()} disabled={state === "busy"}>
        {state === "busy" ? <Spinner /> : t("appLogin.continue")}
      </button>
      <button
        type="button"
        className="mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
        onClick={() => {
          signOut();
          router.replace(`/login?next=${encodeURIComponent(back)}`);
        }}
      >
        {t("appLogin.other")}
      </button>
    </div>
  );
}

export default function AppLoginPage() {
  return (
    <Suspense>
      <AppLoginInner />
    </Suspense>
  );
}
