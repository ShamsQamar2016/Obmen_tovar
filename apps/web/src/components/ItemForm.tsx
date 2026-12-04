"use client";

import { CATEGORIES, MAX_PHOTOS, REGIONS, regionLabel, type Item } from "@obmen/shared";
import { useState } from "react";
import { api, type ItemInput } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export function ItemForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Item;
  submitLabel: string;
  onSubmit: (data: ItemInput) => Promise<void>;
}) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState<string>(initial?.category ?? "");
  const [city, setCity] = useState<string>(initial?.city ?? user?.city ?? "");
  const [wants, setWants] = useState(initial?.wants ?? "");
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    try {
      const room = MAX_PHOTOS - photos.length;
      const uploaded: string[] = [];
      for (const f of Array.from(files).slice(0, room)) {
        uploaded.push((await api.upload(f)).absoluteUrl);
      }
      setPhotos((p) => [...p, ...uploaded]);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("form.uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!category || !city) {
      setError(t("form.needCategoryRegion"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ title, description, category, city, wants: wants.trim() || null, photos });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("form.saveFailed"));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <span className="label">{t("form.photos", { n: photos.length, max: MAX_PHOTOS })}</span>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {photos.map((p, i) => (
            <div key={p} className="group relative aspect-square overflow-hidden rounded-xl border border-stone-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white">{t("form.mainPhoto")}</span>}
              <button
                type="button"
                onClick={() => setPhotos((ps) => ps.filter((x) => x !== p))}
                className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-sm text-white"
                aria-label={t("form.remove")}
              >
                ✕
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 text-stone-500 hover:border-brand hover:text-brand">
              <span className="text-2xl">{uploading ? "⏳" : "📷"}</span>
              <span className="text-xs">{uploading ? t("form.uploading") : t("form.addPhoto")}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                multiple
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  void addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="title">{t("form.title")}</label>
        <input id="title" className="input" required minLength={3} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("form.titlePlaceholder")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="category">{t("form.category")}</label>
          <select id="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">{t("form.choose")}</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {t(`cat.${c.id}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="city">{t("form.region")}</label>
          <select id="city" className="input" value={city} onChange={(e) => setCity(e.target.value)} required>
            <option value="">{t("form.choose")}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{regionLabel(r, lang)}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="description">{t("form.description")}</label>
        <textarea id="description" className="input min-h-28" maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("form.descriptionPlaceholder")} />
      </div>

      <div>
        <label className="label" htmlFor="wants">{t("form.wants")}</label>
        <input id="wants" className="input" maxLength={300} value={wants} onChange={(e) => setWants(e.target.value)} placeholder={t("form.wantsPlaceholder")} />
        <p className="mt-1 text-xs text-stone-500">{t("form.wantsHint")}</p>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving || uploading}>
        {saving ? t("common.saving") : submitLabel}
      </button>
    </form>
  );
}
