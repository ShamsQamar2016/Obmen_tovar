"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/** Ботдаги /site ҳаволаси: бир марталик токенни JWT'га алмаштириб, сайтни ҳисоб билан очади. */
function TgInner() {
  const token = useSearchParams().get("t") ?? "";
  const router = useRouter();
  const { user, signIn } = useAuth();
  const { t } = useI18n();
  const [failed, setFailed] = useState(!token);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    // Токен манзил қаторида қолмасин (тарих, скриншот).
    window.history.replaceState(null, "", "/auth/tg");
    api
      .loginStatus(token)
      .then((s) => {
        if (s.status === "ok") {
          signIn(s.token, s.user);
          router.replace("/");
        } else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [token, signIn, router]);

  // Ҳавола эскирган, лекин браузерда аллақачон кирилган бўлса — шунчаки сайтни очамиз.
  useEffect(() => {
    if (failed && user) router.replace("/");
  }, [failed, user, router]);

  if (!failed || user) {
    return (
      <div className="py-16 text-center">
        <Spinner />
        <p className="mt-2 text-stone-500">{t("tgLink.signingIn")}</p>
      </div>
    );
  }
  return (
    <div className="card mx-auto max-w-md p-6 text-center">
      <div className="text-4xl">⌛</div>
      <p className="mt-3 text-stone-700">{t("tgLink.expired")}</p>
      <Link href="/login" className="btn-primary mt-5">{t("tgLink.toLogin")}</Link>
    </div>
  );
}

export default function TgLoginPage() {
  return (
    <Suspense>
      <TgInner />
    </Suspense>
  );
}
