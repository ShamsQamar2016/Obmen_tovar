import type { Metadata } from "next";
import { NotFoundView } from "@/components/ui";
import { currentLang, t } from "@/lib/seo";

/** Варақ номи ҳам «топилмади» бўлсин (акс ҳолда бош саҳифаники чиқади). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await currentLang(), "notFound.title"), robots: { index: false } };
}

/** Мавжуд бўлмаган саҳифа: тушунарли матн ва бош саҳифага тугма (Next'нинг инглизча 404 ўрнига). */
export default function NotFound() {
  return <NotFoundView />;
}
