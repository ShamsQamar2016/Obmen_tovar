import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, ScrollView, View } from "react-native";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { Art } from "../components/Art";
import { Display } from "../components/Display";
import { Sky } from "../components/Sky";
import { LegalLinks } from "../components/LegalLinks";
import { Button, Field, LangPicker, s } from "../components/ui";
import { WEB_URL, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

export default function LoginScreen() {
  const { user, signIn } = useAuth();
  const { t, lang } = useI18n();
  const [cfg, setCfg] = useState<{ telegramBot: string | null; devLogin: boolean } | null>(null);
  const [waiting, setWaiting] = useState<false | "telegram" | "web">(false);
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
        setError(t("login.timeout"));
        return;
      }
      const st = await api.loginStatus(p.token).catch(() => null);
      if (st?.status === "ok") {
        pending.current = null;
        setWaiting(false);
        await signIn(st.token, st.user);
      } else if (st?.status === "expired") {
        setWaiting(false);
        setError(t("login.expired"));
      }
    };
    const timer = setInterval(check, 2000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && void check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [waiting, signIn, t]);

  async function telegram() {
    setError(null);
    try {
      const start = await api.loginStart();
      pending.current = { token: start.token, expires: new Date(start.expiresAt).getTime() };
      setWaiting("telegram");
      await Linking.openURL(start.botUrl);
    } catch (e) {
      setWaiting(false);
      setError(e instanceof Error ? e.message : t("login.openFailed"));
    }
  }

  /** Google ёки почта: сайтни браузерда очамиз, у ерда кирилгач, илова шу токен билан киради. */
  async function web() {
    setError(null);
    try {
      const start = await api.appLoginStart();
      pending.current = { token: start.token, expires: new Date(start.expiresAt).getTime() };
      setWaiting("web");
      await Linking.openURL(`${WEB_URL}/auth/app?t=${start.token}`);
    } catch (e) {
      setWaiting(false);
      setError(e instanceof Error ? e.message : t("login.openFailed"));
    }
  }

  async function dev() {
    try {
      const st = await api.devLogin(devName, lang);
      if (st.status === "ok") await signIn(st.token, st.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, alignItems: "stretch" }} keyboardShouldPersistTaps="handled">
      <Sky style={{ alignItems: "center", margin: -24, marginBottom: 24, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 26 }}>
        <View style={{ marginTop: -24, marginBottom: -28 }}>
          <Art id="swap" size={360} />
        </View>
        <Display size={32}>Almashaman</Display>
        <Text style={{ color: colors.ink, textAlign: "center", marginTop: 6, fontSize: 15, lineHeight: 21 }}>{t("login.text")}</Text>
      </Sky>

      {cfg?.telegramBot ? (
        <Button
          title={waiting === "telegram" ? t("login.waiting") : t("login.telegram")}
          variant="telegram"
          onPress={telegram}
          disabled={!!waiting}
        />
      ) : null}
      {waiting === "telegram" && (
        <Text style={[s.muted, { textAlign: "center", marginTop: 10 }]}>{t("login.waitingHintApp")}</Text>
      )}

      {cfg?.telegramBot && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 16 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text style={s.muted}>{t("login.or")}</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>
      )}

      <Button
        title={waiting === "web" ? t("login.waiting") : t("login.web")}
        variant="ghost"
        onPress={web}
        disabled={!!waiting}
      />
      {waiting === "web" && <Text style={[s.muted, { textAlign: "center", marginTop: 10 }]}>{t("login.webHint")}</Text>}

      {cfg?.devLogin && (
        <View style={{ marginTop: 28, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 }}>
          <Field label={t("login.devTitle")} value={devName} onChangeText={setDevName} placeholder={t("login.devName")} />
          <Button title={t("nav.loginShort")} variant="ghost" onPress={dev} disabled={devName.trim().length < 2} />
        </View>
      )}

      {error && <Text style={{ color: colors.red, textAlign: "center", marginTop: 16 }}>{error}</Text>}

      <LangPicker style={{ marginTop: 32, alignItems: "center" }} />
      <Pressable onPress={() => router.push("/contact")} hitSlop={8} style={{ marginTop: 20, alignSelf: "center", padding: 6 }}>
        <Text style={{ color: colors.muted, fontSize: 14, textDecorationLine: "underline" }}>{t("footer.contact")}</Text>
      </Pressable>
      <LegalLinks />
    </ScrollView>
  );
}
