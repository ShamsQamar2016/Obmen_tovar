"use client";

import { useParams, useRouter } from "next/navigation";
import { ItemForm } from "@/components/ItemForm";
import { ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";

export default function EditItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useRequireAuth();
  const { data: item, error } = useLoad(() => api.item(id), [id, user?.id]);

  if (error) return <ErrorBox message={error} />;
  if (!user || !item) return <Spinner />;
  if (item.owner.id !== user.id) return <ErrorBox message="Бу буюм сизники эмас" />;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">Буюмни таҳрирлаш</h1>
      <div className="card p-5 sm:p-6">
        <ItemForm
          initial={item}
          submitLabel="Сақлаш"
          onSubmit={async (data) => {
            await api.updateItem(id, data);
            router.push(`/items/${id}`);
          }}
        />
      </div>
    </div>
  );
}
