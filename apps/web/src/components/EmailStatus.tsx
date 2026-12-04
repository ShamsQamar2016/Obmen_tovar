"use client";

import type { Me } from "@obmen/shared";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/** Профилда: почта, тасдиқланганми ва тасдиқлаш хатини қайта юбориш. */
export function EmailStatus({ user }: { user: Me }) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [mail, setMail] = useState(false);
  useEffect(() => {
    api.config().then((c) => setMail(!!c.mail)).catch(() => {});
  }, []);
  if (!user.email || user.googleEmail) return null;

  async function resend() {
    setState("busy");
    try {
      const r = await api.resendVerify();
      setState(r.sent ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <p className="break-words text-sm text-stone-500">
      {t("profile.email", { email: user.email })}{" "}
      <span className={user.emailVerified ? "text-green-700" : "text-amber-700"}>
        ({user.emailVerified ? t("profile.emailVerified") : t("profile.emailNotVerified")})
      </span>
      {mail && !user.emailVerified && state !== "sent" && (
        <button type="button" onClick={resend} disabled={state === "busy"} className="block text-brand hover:underline disabled:opacity-50">
          {t("profile.resendVerify")}
        </button>
      )}
      {state === "sent" && <span className="ml-2 text-green-700">{t("profile.verifySent")}</span>}
      {state === "error" && <span className="ml-2 text-red-700">{t("common.error")}</span>}
    </p>
  );
}
