"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { androidIntent, safeSitePath } from "@/lib/app-link";
import { useI18n } from "@/lib/i18n";

/**
 * Android'да иловани керакли саҳифада очади (ўрнатилмаган бўлса — юклаб олиш саҳифаси).
 * Бошқа қурилмаларда (компьютер, iPhone) сайтнинг ўзи очилади.
 */
export function OpenInApp() {
  const { t } = useI18n();
  const router = useRouter();
  const to = safeSitePath(useSearchParams().get("to"));
  const [intent, setIntent] = useState<string | null>(null);

  useEffect(() => {
    if (!/android/i.test(navigator.userAgent)) {
      router.replace(to);
      return;
    }
    const url = androidIntent(to, window.location.origin);
    setIntent(url);
    window.location.href = url;
  }, [to, router]);

  if (!intent) return <div className="py-20 text-center text-stone-500">…</div>;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-14 text-center">
      <Icon name="phone" className="mx-auto h-14 w-14" />
      <h1 className="text-xl font-bold">{t("openApp.title")}</h1>
      <a href={intent} className="btn-primary w-full py-3.5 text-base">{t("openApp.btn")}</a>
      <Link href={to} className="btn-ghost w-full py-3">{t("openApp.site")}</Link>
      <p className="text-sm text-stone-500">{t("openApp.hint")}</p>
    </div>
  );
}
