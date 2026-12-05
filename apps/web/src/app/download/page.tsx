import type { Metadata } from "next";
import Image from "next/image";
import { APP_RELEASE } from "@/lib/links";
import { alternates, currentLang, DEFAULT_OG_IMAGES, t } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return {
    title: `${t(lang, "dl.title")}`,
    description: t(lang, "dl.lead"),
    alternates: alternates("/download", lang),
    openGraph: { title: t(lang, "dl.title"), description: t(lang, "dl.lead"), images: DEFAULT_OG_IMAGES },
  };
}

/** Android иловасини юклаб олиш саҳифаси. */
export default async function DownloadPage() {
  const lang = await currentLang();
  const steps = (["dl.step1", "dl.step2", "dl.step3", "dl.step4"] as const).map((k) => t(lang, k));
  return (
    <div className="mx-auto max-w-xl">
      <div className="card flex flex-col items-center p-6 text-center sm:p-8">
        <Image src="/icon.png" alt="" width={96} height={96} className="rounded-3xl shadow-lg shadow-emerald-900/20" priority />
        <h1 className="mt-5 text-2xl font-bold">{t(lang, "dl.title")}</h1>
        <p className="mt-2 text-stone-600">{t(lang, "dl.lead")}</p>
        <a href={APP_RELEASE.apkUrl} className="btn-primary mt-6 px-6 py-3 text-lg">
          {t(lang, "dl.btn")}
        </a>
        <p className="mt-2 text-sm text-stone-500">{t(lang, "dl.meta", { v: APP_RELEASE.version })}</p>
        <p className="mt-1 text-sm font-medium text-brand-dark">{t(lang, "dl.play")}</p>
      </div>
      <div className="card mt-4 p-5 sm:p-6">
        <h2 className="mb-3 font-bold">{t(lang, "dl.howTitle")}</h2>
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">{i + 1}</span>
              <span className="text-stone-700">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-stone-500">🍏 {t(lang, "dl.ios")}</p>
      </div>
    </div>
  );
}
