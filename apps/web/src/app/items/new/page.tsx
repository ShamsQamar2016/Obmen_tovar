"use client";

import { useRouter } from "next/navigation";
import { ItemForm } from "@/components/ItemForm";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/hooks";

export default function NewItemPage() {
  const router = useRouter();
  const { user } = useRequireAuth();
  if (!user) return <Spinner />;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">Янги буюм</h1>
      <p className="mb-6 text-stone-500">Яхши расм ва аниқ тавсиф кўпроқ таклиф олиб келади.</p>
      <div className="card p-5 sm:p-6">
        <ItemForm
          submitLabel="Жойлаш"
          onSubmit={async (data) => {
            const item = await api.createItem(data);
            router.push(`/items/${item.id}`);
          }}
        />
      </div>
    </div>
  );
}
