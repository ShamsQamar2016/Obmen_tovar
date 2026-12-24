"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

function VerifyInner() {
  const token = useSearchParams().get("token") ?? "";
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<"checking" | "ok" | "fail">(token ? "checking" : "fail");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Ҳавола бир марталик: React икки марта чақирса ҳам бир марта юборамиз.
    if (!token || started.current) return;
    started.current = true;
    api
      .verifyEmail(token)
      .then(() => {
        setState("ok");
        void refresh();
      })
      .catch((e) => {
        setState("fail");
        setError(e instanceof Error ? e.message : null);
      });
  }, [token, refresh]);

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 text-center sm:p-8">
        <Icon name="mail" className="mx-auto h-12 w-12" />
        <h1 className="mt-3 text-2xl font-bold">{t("verify.title")}</h1>
        {state === "checking" && <p className="mt-4 text-stone-500">{t("verify.checking")}</p>}
        {state === "ok" && <p className="mt-4 rounded-xl bg-green-50 p-3 text-green-800">{t("verify.ok")}</p>}
        {state === "fail" && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error ?? t("err.linkInvalid")}</p>}
        <Link href={user ? "/profile" : "/login"} className="btn-ghost mt-6">
          {user ? t("nav.profile") : t("nav.loginShort")}
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyInner />
    </Suspense>
  );
}
