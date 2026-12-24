import { notFound } from "next/navigation";
import { PREVIEW } from "@/lib/seo";

/** Вақтинча: синов нусхасида саҳифаларни телефон энида кўриш (релиздан олдин ўчирилади). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (!PREVIEW) notFound();
  const { u = "/", w = "390,360", h = "844" } = await searchParams;
  return (
    <div className="fixed inset-0 z-50 flex gap-4 overflow-auto bg-stone-700 p-2">
      {u.split(",").flatMap((p) => w.split(",").map((x) => <iframe key={p + x} src={p} style={{ width: Number(x), height: Number(h), flex: "none", background: "#fff", border: 0 }} />))}
    </div>
  );
}
