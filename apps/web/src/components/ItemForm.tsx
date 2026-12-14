"use client";

import { CATEGORIES, MAX_PHOTOS, REGIONS, categoryIcon, districtOptions, isFreeOnlyCategory, regionLabel, type Item } from "@obmen/shared";
import { useEffect, useState } from "react";
import { api, type AiDescribeResult, type ItemInput } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SafetyTips } from "./SafetyTips";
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
  const [district, setDistrict] = useState<string>(initial?.district ?? "");
  const districts = districtOptions(city, lang);
  const [free, setFree] = useState(initial?.free ?? false);
  // Уй ҳайвонлари фақат текинга ҳадя қилинади.
  const freeOnly = isFreeOnlyCategory(category);
  const isFree = free || freeOnly;
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Тугма доим кўринади; фақат сервер аниқ «AI ўчиқ» деса яширинади (интернет узилса ҳам йўқолиб қолмасин).
  const [aiOn, setAiOn] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiDescribeResult | null>(null);

  useEffect(() => {
    api.config().then((c) => setAiOn(c.ai !== false)).catch(() => {});
  }, []);

  /** Расмдан AI ёзиб беради: ном, тоифа, тавсиф. */
  async function aiFill() {
    setAiBusy(true);
    setAiError(null);
    try {
      const r = await api.aiDescribe(photos.slice(0, 3));
      setTitle(r.title);
      setCategory(r.category);
      setDescription(r.description);
      setAiResult(r);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setAiBusy(false);
    }
  }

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
      await onSubmit({ title, description, category, city, district: district || null, wants: null, free: isFree, photos });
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
                accept="image/*"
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

      {aiOn && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              className="btn-primary shrink-0"
              onClick={() => void aiFill()}
              disabled={aiBusy || uploading || photos.length === 0}
            >
              {aiBusy ? t("ai.working") : t("ai.fill")}
            </button>
            <p className="min-w-0 text-sm text-stone-600">
              {photos.length === 0 ? t("ai.needPhoto") : aiResult ? t("ai.filled") : t("ai.fillHint")}
            </p>
          </div>
          {aiError && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{aiError}</div>}
          {aiResult && <AiMatches result={aiResult} />}
        </div>
      )}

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
          <select
            id="city"
            className="input"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setDistrict("");
            }}
            required
          >
            <option value="">{t("form.choose")}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{regionLabel(r, lang)}</option>
            ))}
          </select>
        </div>
        {districts.length > 0 && (
          <div className="sm:col-start-2">
            <label className="label" htmlFor="district">{t("form.district")}</label>
            <select id="district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">{t("form.districtNone")}</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="description">{t("form.description")}</label>
        <textarea id="description" className="input min-h-28" maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("form.descriptionPlaceholder")} />
      </div>

      <label className={`flex items-start gap-3 rounded-2xl border p-4 transition ${freeOnly ? "" : "cursor-pointer"} ${isFree ? "border-rose-400 bg-rose-50" : "border-stone-200 bg-white hover:bg-stone-50"}`}>
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-rose-500" checked={isFree} disabled={freeOnly} onChange={(e) => setFree(e.target.checked)} />
        <span>
          <span className="block font-semibold">{t("form.free")}</span>
          <span className="mt-0.5 block text-sm text-stone-600">{t(freeOnly ? "form.petsFreeOnly" : "form.freeHint")}</span>
        </span>
      </label>

      {!initial && <SafetyTips compact />}

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving || uploading}>
        {saving ? t("common.saving") : submitLabel}
      </button>
    </form>
  );
}

/** AI таклифлари: сайтдаги мос эълонлар (янги варақда очилади — форма йўқолмайди). */
function AiMatches({ result }: { result: AiDescribeResult }) {
  const { t } = useI18n();
  const { wantedBy, forYou } = result.matches;
  return (
    <div className="mt-4 space-y-4">
      <MatchList title={t("ai.wantedBy")} items={wantedBy} />
      <MatchList title={t("ai.forYou")} items={forYou} />
      {wantedBy.length + forYou.length === 0 ? (
        <p className="text-sm text-stone-500">{t("ai.noMatches")}</p>
      ) : (
        <p className="text-xs text-stone-500">{t("ai.matchesHint")}</p>
      )}
    </div>
  );
}

function MatchList({ title, items }: { title: string; items: Item[] }) {
  const { t } = useI18n();
  if (!items.length) return null;
  return (
    <div>
      <p className="text-sm font-semibold text-stone-700">{title}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <a
            key={i.id}
            href={`/items/${i.id}`}
            target="_blank"
            rel="noopener"
            className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-2 hover:border-brand"
          >
            {i.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.photos[0]} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-2xl">{categoryIcon(i.category)}</span>
            )}
            <span className="min-w-0">
              <span className="line-clamp-1 text-sm font-medium">{i.title}</span>
              <span className="line-clamp-1 text-xs text-stone-500">{i.owner.name}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
