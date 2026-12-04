import { REGIONS } from "@obmen/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Switch, Text, View } from "react-native";
import { RequireAuth } from "../../components/RequireAuth";
import { Avatar, Button, Chips, Field, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

function Profile() {
  const { user, setUser, signOut } = useAuth();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);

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
      Alert.alert("Сақланди ✅");
    } catch (e) {
      Alert.alert("Хатолик", e instanceof Error ? e.message : "");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 }}>
        <Avatar name={user.name} url={user.avatarUrl} size={64} />
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>{user.name}</Text>
          <Text style={s.muted}>
            {user.telegramLinked ? `✈️ Telegram уланган${user.telegramUsername ? `: @${user.telegramUsername}` : ""}` : "Telegram уланмаган"}
          </Text>
        </View>
      </View>
      <Button title="📎 Менинг алмашув занжирим" variant="ghost" onPress={() => router.push(`/users/${user.id}`)} style={{ marginBottom: 20 }} />

      <Field label="Исм" value={name} onChangeText={setName} maxLength={60} />
      <Chips label="Ҳудуд" value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: r }))} />
      <Field label="Телефон" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+998 90 123 45 67" hint="Бошқаларга кўрсатилмайди." />
      <Field label="Ўзингиз ҳақингизда" value={bio} onChangeText={setBio} multiline maxLength={500} />
      <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 16 }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "600", color: colors.text }}>Telegram хабарномалари</Text>
          <Text style={s.muted}>Таклиф, жавоб ва хабарлар Telegram'га келади</Text>
        </View>
        <Switch value={notify} onValueChange={setNotify} trackColor={{ true: colors.brand }} />
      </View>
      <Button title="Сақлаш" onPress={save} loading={saving} />
      <Button
        title="Чиқиш"
        variant="ghost"
        style={{ marginTop: 10 }}
        onPress={() =>
          Alert.alert("Чиқасизми?", "", [
            { text: "Йўқ", style: "cancel" },
            { text: "Ҳа, чиқиш", style: "destructive", onPress: () => void signOut() },
          ])
        }
      />
    </ScrollView>
  );
}

export default function ProfileScreen() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}
