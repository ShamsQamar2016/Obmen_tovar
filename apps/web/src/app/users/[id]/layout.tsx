import type { Metadata } from "next";
import { serverApi } from "@/lib/seo";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

/** Профиль ва занжир саҳифалари вкладкасида фойдаланувчи исми. */
export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { id } = await params;
  const data = /^[\w-]{1,64}$/.test(id) ? await serverApi<{ user: { name: string } }>(`/users/${id}`) : null;
  return data ? { title: data.user.name } : { robots: { index: false } };
}

export default function Layout({ children }: Props) {
  return children;
}
