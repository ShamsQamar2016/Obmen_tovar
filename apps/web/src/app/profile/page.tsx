"use client";

import { HapticsSwitch } from "@/components/Haptics";
import { Icon } from "@/components/Icon";
import { REGIONS, regionLabel } from "@obmen/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LangSelect } from "@/components/Header";
import { EmailStatus } from "@/components/EmailStatus";
import { LinkTelegram } from "@/components/LinkTelegram";
import { Avatar, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

export default function ProfilePage() {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { setUser, signOut } = useAuth();
  const { t, lang } = useI18n();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [notify, setNotify] = useState(true);
  const [showPhone, setShowPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city ?? "");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setNotify(user.notifyTelegram);
    setShowPhone(!!user.showPhone);
  }, [user]);

  if (!user) return <Spinner />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const u = await api.updateMe({ name, city: city || null, phone: phone || null, showPhone, bio: bio || null, notifyTelegram: notify });
      setUser(u);
      setMsg({ ok: true, text: t("profile.saved") });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t("common.error") });
    } finally {
      setSaving(false);
    }
  }

  /** Профил расмини алмаштириш (file) ёки олиб ташлаш (null). */
  async function setPhoto(file: File | null) {
    setPhotoBusy(true);
    setPhotoMsg(null);
    try {
      const avatarUrl = file ? (await api.upload(file)).absoluteUrl : null;
      setUser(await api.updateMe({ avatarUrl }));
      setPhotoMsg({ ok: true, text: t("profile.photoSaved") });
    } catch (err) {
      setPhotoMsg({ ok: false, text: err instanceof Error ? err.message : t("common.error") });
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex shrink-0 flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={photoBusy}
            className="group relative rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            aria-label={t("profile.changePhoto")}
            title={t("profile.changePhoto")}
          >
            <Avatar name={user.name} url={user.avatarUrl} size={72} />
            <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-brand text-sm text-white shadow group-hover:scale-110">
              {photoBusy ? "…" : <Icon name="camera" className="h-4 w-4" />}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void setPhoto(f);
            }}
          />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{t("nav.profile")}</h1>
          <p className="text-sm text-stone-500">
            {user.telegramLinked ? `${t("profile.tgLinked")}${user.telegramUsername ? `: @${user.telegramUsername}` : ""}` : t("profile.tgNotLinked")}
          </p>
          {user.googleEmail && <p className="text-sm text-stone-500">{t("profile.googleLinked", { email: user.googleEmail })}</p>}
          <EmailStatus user={user} />
          <div className="mt-1 flex flex-wrap gap-x-3 text-sm">
            <button type="button" className="font-medium text-brand hover:underline" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
              {t("profile.changePhoto")}
            </button>
            {user.avatarUrl && (
              <button type="button" className="text-stone-400 hover:text-red-600 hover:underline" disabled={photoBusy} onClick={() => void setPhoto(null)}>
                {t("profile.removePhoto")}
              </button>
            )}
          </div>
          {photoMsg && <p className={`mt-1 text-sm ${photoMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{photoMsg.text}</p>}
        </div>
      </div>
      {!user.telegramLinked && (
        <div className="mb-6">
          <LinkTelegram onLinked={setUser} />
        </div>
      )}
      <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="name">{t("profile.name")}</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required />
        </div>
        <div>
          <label className="label" htmlFor="city">{t("profile.region")}</label>
          <select id="city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">{t("profile.regionNone")}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{regionLabel(r, lang)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="phone">{t("profile.phone")}</label>
          <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" />
          <p className="mt-1 text-xs text-stone-500">{t("profile.phoneHint")}</p>
          <label className="mt-2 flex items-start gap-3 rounded-xl bg-stone-50 p-3">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-brand" checked={showPhone} onChange={(e) => setShowPhone(e.target.checked)} />
            <span>
              <span className="font-medium">{t("profile.showPhone")}</span>
              <span className="block text-sm text-stone-500">{t("profile.showPhoneHint")}</span>
            </span>
          </label>
        </div>
        <div>
          <label className="label" htmlFor="bio">{t("profile.bio")}</label>
          <textarea id="bio" className="input min-h-20" maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div>
          <span className="label">{t("common.language")}</span>
          <LangSelect />
        </div>
        <label className="flex items-center gap-3 rounded-xl bg-stone-50 p-3">
          <input type="checkbox" className="h-5 w-5 accent-brand" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span>
            <span className="font-medium">{t("profile.notify")}</span>
            <span className="block text-sm text-stone-500">{t("profile.notifyHint")}</span>
          </span>
        </label>
        {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <button className="btn-primary" disabled={saving}>{saving ? t("common.saving") : t("common.save")}</button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              signOut();
              router.push("/");
            }}
          >
            {t("profile.logout")}
          </button>
        </div>
      </form>
      <HapticsSwitch />
      <Link href="/searches" className="card mt-4 flex items-center justify-between p-4 font-medium hover:bg-stone-50">
        <span>{t("alerts.myLink")}</span>
        <span aria-hidden>→</span>
      </Link>
      <p className="mt-6 text-center">
        <Link href="/delete-account" className="text-sm text-stone-400 underline-offset-2 hover:text-red-600 hover:underline">
          {t("account.delete")}
        </Link>
      </p>
    </div>
  );
}
