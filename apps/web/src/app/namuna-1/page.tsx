import type { Item, Page } from "@obmen/shared";
import { notFound } from "next/navigation";
import { UltraHome } from "@/components/ultra/UltraHome";
import { PREVIEW, serverApi } from "@/lib/seo";

/** Янги кўриниш намунаси: фақат синов хизматида очилади, ҳақиқий сайтда бу манзил йўқ. */
export default async function Namuna() {
  if (!PREVIEW) notFound();
  return <UltraHome skin="night" initial={await serverApi<Page<Item>>("/items?limit=24")} />;
}
