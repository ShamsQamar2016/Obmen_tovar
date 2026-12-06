import { REGIONS, regionLabel } from "@obmen/shared";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { KeyboardSafe } from "../../components/KeyboardSafe";
import { RequireAuth } from "../../components/RequireAuth";
import { Avatar, Button, Chips, Field, LangPicker, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useI18n } from "../../lib/i18n";
import { colors } from "../../lib/theme";

const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Профилнинг энг пастида: APK версияси ва ҳозир ишлаётган янгиланиш (OTA) санаси. */
function AppVersion() {
  const { t } = useI18n();
  const version = Updates.runtimeVersion || Constants.expoConfig?.version || "—";
  const ota = !Updates.isEmbeddedLaunch && Updates.createdAt ? Updates.createdAt : null;
  return (
    <View style={{ alignItems: "center", marginTop: 18, marginBottom: 8, gap: 2 }}>
      <Text style={{ color: colors.muted, fontSize: 13 }}>
        {t("profile.appVersion")}: <Text style={{ fontWeight: "700", color: colors.text }}>{version}</Text>
      </Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>
        {t("profile.appUpdate")}: {ota ? `${fmt(ota)} · #${(Updates.updateId ?? "").slice(0, 8)}` : t("profile.appUpdateNone")}
      </Text>
    </View>
  );
}

function Profile() {
  const { user, setUser, signOut } = useAuth();
  const { t, lang } = useI18n();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);

  // Google Play талаби: ҳисобни илованинг ўзида ўчириш мумкин бўлиши керак.
  function confirmDelete() {
    Alert.alert(t("account.deleteTitle"), `${t("account.deleteText")}\n\n${t("account.deleteWarn")}`, [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("account.deleteConfirm"),
        style: "destructive",
        onPress: async () => {
          try {
            await api.deleteAccount();
            await signOut();
            Alert.alert(t("account.deleteDone"));
            router.replace("/");
          } catch (e) {
            Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
          }
        },
      },
    ]);
  }

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city ?? "");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setNotify(user.notifyTelegram);
  }, [user]);

  if (!user) return null;

  async function save() {
    setSaving(true);
    try {
      const u = await api.updateMe({ name, city: city || null, phone: phone || null, bio: bio || null, notifyTelegram: notify });
      setUser(u);
      Alert.alert(t("profile.saved"));
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardSafe>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <Avatar name={user.name} url={user.avatarUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>{user.name}</Text>
            <Text style={s.muted}>
              {user.telegramLinked ? `${t("profile.tgLinked")}${user.telegramUsername ? `: @${user.telegramUsername}` : ""}` : t("profile.tgNotLinked")}
            </Text>
          </View>
        </View>
        <Button title={`📎 ${t("chain.mine")}`} variant="ghost" onPress={() => router.push(`/users/${user.id}`)} style={{ marginBottom: 10 }} />
        <Button title={`♡ ${t("fav.title")}`} variant="ghost" onPress={() => router.push("/favorites")} style={{ marginBottom: 10 }} />
        <Button title={t("footer.contact")} variant="ghost" onPress={() => router.push("/contact")} style={{ marginBottom: 20 }} />
        <LangPicker style={{ marginBottom: 14 }} />

        <Field label={t("profile.name")} value={name} onChangeText={setName} maxLength={60} />
        <Chips label={t("profile.region")} value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: regionLabel(r, lang) }))} />
        <Field label={t("profile.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+998 90 123 45 67" hint={t("profile.phoneHint")} />
        <Field label={t("profile.bio")} value={bio} onChangeText={setBio} multiline maxLength={500} />
        <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "600", color: colors.text }}>{t("profile.notify")}</Text>
            <Text style={s.muted}>{t("profile.notifyHint")}</Text>
          </View>
          <Switch value={notify} onValueChange={setNotify} trackColor={{ true: colors.brand }} />
        </View>
        <Button title={t("common.save")} onPress={save} loading={saving} />
        <Button
          title={t("profile.logout")}
          variant="ghost"
          style={{ marginTop: 10 }}
          onPress={() =>
            Alert.alert(t("profile.logoutConfirm"), "", [
              { text: t("common.no"), style: "cancel" },
              { text: t("profile.logout"), style: "destructive", onPress: () => void signOut() },
            ])
          }
        />
        <Pressable onPress={confirmDelete} hitSlop={8} style={{ alignSelf: "center", marginTop: 22, padding: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{t("account.delete")}</Text>
        </Pressable>
        <AppVersion />
      </ScrollView>
    </KeyboardSafe>
  );
}

export default function ProfileScreen() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}
