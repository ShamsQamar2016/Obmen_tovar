import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, ScrollView, Text, View } from "react-native";
import { Button, Field, s } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";

export default function LoginScreen() {
  const { user, signIn } = useAuth();
  const [cfg, setCfg] = useState<{ telegramBot: string | null; devLogin: boolean } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devName, setDevName] = useState("");
  const pending = useRef<{ token: string; expires: number } | null>(null);

  useEffect(() => {
    api.config().then(setCfg).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!user) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [user]);

  // Кириш тасдиқланганини текшириб турамиз; Telegram'дан қайтганда дарҳол текширамиз.
  useEffect(() => {
    if (!waiting) return;
    const check = async () => {
      const p = pending.current;
      if (!p) return;
      if (Date.now() > p.expires) {
        setWaiting(false);
        setError("Вақт тугади. Қайтадан уриниб кўринг.");
        return;
      }
      const st = await api.loginStatus(p.token).catch(() => null);
      if (st?.status === "ok") {
        pending.current = null;
        setWaiting(false);
        await signIn(st.token, st.user);
      } else if (st?.status === "expired") {
        setWaiting(false);
        setError("Ҳавола эскирди. Қайтадан уриниб кўринг.");
      }
    };
    const t = setInterval(check, 2000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && void check());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [waiting, signIn]);

  async function telegram() {
    setError(null);
    try {
      const start = await api.loginStart();
      pending.current = { token: start.token, expires: new Date(start.expiresAt).getTime() };
      setWaiting(true);
      await Linking.openURL(start.botUrl);
    } catch (e) {
      setWaiting(false);
      setError(e instanceof Error ? e.message : "Telegram очилмади");
    }
  }

  async function dev() {
    try {
      const st = await api.devLogin(devName);
      if (st.status === "ok") await signIn(st.token, st.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Хатолик");
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, alignItems: "stretch" }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: "center", marginBottom: 20 }}>
        <Text style={{ fontSize: 56 }}>📎</Text>
        <Text style={[s.h1, { marginTop: 8 }]}>Obmen Tovar</Text>
        <Text style={[s.muted, { textAlign: "center", marginTop: 6, fontSize: 15 }]}>
          Telegram орқали бир босишда киринг. Таклифлар ва хабарлар Telegram'ингизга келадиган бўлади.
        </Text>
      </View>

      {cfg?.telegramBot ? (
        <Button
          title={waiting ? "⏳ Telegram'да «Start»ни босинг..." : "✈️ Telegram орқали кириш"}
          variant="telegram"
          onPress={telegram}
          disabled={waiting}
        />
      ) : cfg && !cfg.devLogin ? (
        <Text style={{ color: colors.amber, textAlign: "center" }}>Telegram бот ҳали созланмаган.</Text>
      ) : null}
      {waiting && (
        <Text style={[s.muted, { textAlign: "center", marginTop: 10 }]}>
          Ботда Start тугмасини босгач, иловага қайтинг — ўзи киради.
        </Text>
      )}

      {cfg?.devLogin && (
        <View style={{ marginTop: 28, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 }}>
          <Field label="Синов учун кириш (фақат локал)" value={devName} onChangeText={setDevName} placeholder="Исмингиз" />
          <Button title="Кириш" variant="ghost" onPress={dev} disabled={devName.trim().length < 2} />
        </View>
      )}

      {error && <Text style={{ color: "#b91c1c", textAlign: "center", marginTop: 16 }}>{error}</Text>}
    </ScrollView>
  );
}
