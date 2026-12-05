"use client";

import { REGIONS, regionLabel } from "@obmen/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city ?? "");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setNotify(user.notifyTelegram);
  }, [user]);

  if (!user) return <Spinner />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const u = await api.updateMe({ name, city: city || null, phone: phone || null, bio: bio || null, notifyTelegram: notify });
      setUser(u);
      setMsg({ ok: true, text: t("profile.saved") });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t("common.error") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-4">
        <div className="shrink-0">
          <Avatar name={user.name} url={user.avatarUrl} size={64} />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{t("nav.profile")}</h1>
          <p className="text-sm text-stone-500">
            {user.telegramLinked ? `${t("profile.tgLinked")}${user.telegramUsername ? `: @${user.telegramUsername}` : ""}` : t("profile.tgNotLinked")}
          </p>
          {user.googleEmail && <p className="text-sm text-stone-500">{t("profile.googleLinked", { email: user.googleEmail })}</p>}
          <EmailStatus user={user} />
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
      <p className="mt-6 text-center">
        <Link href="/delete-account" className="text-sm text-stone-400 underline-offset-2 hover:text-red-600 hover:underline">
          {t("account.delete")}
        </Link>
      </p>
    </div>
  );
}
