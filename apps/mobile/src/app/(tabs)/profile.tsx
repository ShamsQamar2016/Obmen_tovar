import { REGIONS, regionLabel } from "@obmen/shared";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Switch, View } from "react-native";
import { Text } from "../../components/Text";
import { Display } from "../../components/Display";
import { CameraIcon, MenuRow } from "../../components/Icons";
import { Pressable } from "../../components/Pressable";
import { Sky } from "../../components/Sky";
import { KeyboardSafe } from "../../components/KeyboardSafe";
import { LegalLinks } from "../../components/LegalLinks";
import { RequireAuth } from "../../components/RequireAuth";
import { Avatar, Button, Chips, Field, LangPicker, s } from "../../components/ui";
import { failure, hapticsEnabled, setHapticsEnabled, success, tap } from "../../lib/haptics";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useI18n } from "../../lib/i18n";
import { shrinkPhoto } from "../../lib/image";
import { useTelegramChannel } from "../../lib/channel";
import { plain } from "../../lib/plain";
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
  const [showPhone, setShowPhone] = useState(false);
  const [haptics, setHaptics] = useState(hapticsEnabled());
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const channel = useTelegramChannel();

  /** Профил расми: камера ёки галереядан (квадрат қилиб кесиб) олади ёки олиб ташлайди. */
  async function changePhoto(source: "camera" | "gallery" | "remove") {
    let avatarUrl: string | null = null;
    setPhotoBusy(true);
    try {
      if (source !== "remove") {
        let res: ImagePicker.ImagePickerResult;
        const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 };
        if (source === "camera") {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) return Alert.alert(t("form.cameraDenied"));
          res = await ImagePicker.launchCameraAsync(opts);
        } else {
          res = await ImagePicker.launchImageLibraryAsync(opts);
        }
        if (res.canceled || !res.assets[0]) return;
        avatarUrl = (await api.upload(await shrinkPhoto(res.assets[0]))).absoluteUrl;
      }
      setUser(await api.updateMe({ avatarUrl }));
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
    } finally {
      setPhotoBusy(false);
    }
  }

  function photoMenu() {
    Alert.alert(t("profile.changePhoto"), "", [
      { text: t("form.camera"), onPress: () => void changePhoto("camera") },
      { text: t("form.gallery"), onPress: () => void changePhoto("gallery") },
      ...(user?.avatarUrl ? [{ text: t("profile.removePhoto"), style: "destructive" as const, onPress: () => void changePhoto("remove") }] : []),
      { text: t("common.no"), style: "cancel" as const },
    ]);
  }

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
    setShowPhone(!!user.showPhone);
    // Фақат бошқа ҳисобга кирилганда тўлдирилади: тил ёки расм алмашса, ёзилаётган матн ўчиб кетмасин.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;

  async function save() {
    setSaving(true);
    try {
      const u = await api.updateMe({ name, city: city || null, phone: phone || null, showPhone, bio: bio || null, notifyTelegram: notify });
      setUser(u);
      setPhone(u.phone ?? "");
      success();
      Alert.alert(t("profile.saved"));
    } catch (e) {
      failure();
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardSafe>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Sky style={{ flexDirection: "row", alignItems: "center", gap: 14, margin: -16, marginBottom: 16, paddingHorizontal: 16, paddingVertical: 20 }}>
          <Pressable onPress={photoMenu} disabled={photoBusy} hitSlop={6} accessibilityLabel={t("profile.changePhoto")}>
            <Avatar name={user.name} url={user.avatarUrl} size={72} />
            <View
              style={{
                position: "absolute",
                right: -2,
                bottom: -2,
                width: 28,
                height: 28,
                borderRadius: 14,
                borderWidth: 2,
                borderColor: "#fff",
                backgroundColor: colors.ink,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {photoBusy ? <ActivityIndicator size="small" color="#fff" /> : <CameraIcon />}
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Display size={26} numberOfLines={2}>{user.name}</Display>
            <Text style={{ color: colors.body, fontSize: 13 }}>
              {user.telegramLinked ? `${plain(t("profile.tgLinked"))}${user.telegramUsername ? `: @${user.telegramUsername}` : ""}` : t("profile.tgNotLinked")}
            </Text>
            <Pressable onPress={photoMenu} disabled={photoBusy} hitSlop={6} style={{ marginTop: 4 }}>
              <Text style={{ color: colors.ink, fontWeight: "600", textDecorationLine: "underline" }}>{t("profile.changePhoto")}</Text>
            </Pressable>
          </View>
        </Sky>
        <View style={[s.card, { marginBottom: 20, overflow: "hidden" }]}>
          <MenuRow icon="chain" label={t("chain.mine")} onPress={() => router.push(`/users/${user.id}`)} first />
          <MenuRow icon="heart" label={t("fav.title")} onPress={() => router.push("/favorites")} />
          <MenuRow icon="bell" label={t("alerts.myLink")} onPress={() => router.push("/searches")} />
          {channel && <MenuRow icon="news" label={t("news.title")} onPress={() => router.push("/news")} />}
          <MenuRow icon="chat" label={t("footer.contact")} onPress={() => router.push("/contact")} />
        </View>
        <LangPicker style={{ marginBottom: 14 }} />
        <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 16 }]}>
          <Text style={{ flex: 1, fontWeight: "600", color: colors.text }}>{t("profile.haptics")}</Text>
          <Switch
            value={haptics}
            onValueChange={(on) => {
              setHaptics(on);
              setHapticsEnabled(on);
            }}
            trackColor={{ true: colors.brand }}
          />
        </View>

        <Field label={t("profile.name")} value={name} onChangeText={setName} maxLength={60} />
        <Chips label={t("profile.region")} value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: regionLabel(r, lang) }))} />
        <Field label={t("profile.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+998 90 123 45 67" hint={t("profile.phoneHint")} />
        <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "600", color: colors.text }}>{t("profile.showPhone")}</Text>
            <Text style={s.muted}>{t("profile.showPhoneHint")}</Text>
          </View>
          <Switch value={showPhone} onValueChange={(on) => {
            tap();
            setShowPhone(on);
          }} trackColor={{ true: colors.brand }} />
        </View>
        <Field label={t("profile.bio")} value={bio} onChangeText={setBio} multiline maxLength={500} />
        <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "600", color: colors.text }}>{t("profile.notify")}</Text>
            <Text style={s.muted}>{t("profile.notifyHint")}</Text>
          </View>
          <Switch value={notify} onValueChange={(on) => {
            tap();
            setNotify(on);
          }} trackColor={{ true: colors.brand }} />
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
        <LegalLinks />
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
