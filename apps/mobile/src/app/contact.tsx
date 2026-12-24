import { useEffect, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { KeyboardSafe } from "../components/KeyboardSafe";
import { Button, Chips, Field, s } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

type Kind = "QUESTION" | "PROBLEM" | "IDEA";
const KINDS: Kind[] = ["QUESTION", "PROBLEM", "IDEA"];

/** Админ билан алоқа: савол, муаммо ёки таклиф. Кирмаган одам ҳам ёза олади (жавоб учун алоқа билан). */
export default function ContactScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [kind, setKind] = useState<Kind>("QUESTION");
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [bot, setBot] = useState<string | null>(null);

  useEffect(() => {
    api.config().then((c) => setBot(c.telegramBot)).catch(() => {});
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.feedback({ kind, text: text.trim(), contact: contact.trim() || null });
      setSent(true);
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  const canSend = text.trim().length >= 5 && (!!user || contact.trim().length > 0);

  return (
    <KeyboardSafe>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={[s.muted, { fontSize: 15, marginBottom: 16, lineHeight: 21 }]}>{t("contact.intro")}</Text>
        {sent ? (
          <View style={[s.card, { padding: 20, alignItems: "center" }]}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text, textAlign: "center" }}>{t("contact.sent")}</Text>
            <Button title={t("contact.another")} variant="ghost" onPress={() => setSent(false)} style={{ marginTop: 14, alignSelf: "stretch" }} />
          </View>
        ) : (
          <>
            <Chips
              label={t("contact.kind")}
              value={kind}
              onChange={(v) => v && setKind(v)}
              options={KINDS.map((k) => ({ value: k, label: t(`feedback.kind.${k}`) }))}
            />
            <Field label={t("contact.text")} value={text} onChangeText={setText} multiline maxLength={3000} placeholder={t("contact.textPlaceholder")} style={{ minHeight: 140 }} />
            <Field
              label={t("contact.contact")}
              value={contact}
              onChangeText={setContact}
              maxLength={120}
              autoCapitalize="none"
              placeholder={user?.email ?? "example@gmail.com / +998 90 123 45 67"}
              hint={t(user ? "contact.contactHintUser" : "contact.contactHint")}
            />
            {error && <Text style={{ color: colors.red, marginBottom: 12 }}>{error}</Text>}
            <Button title={t("contact.send")} onPress={submit} loading={busy} disabled={!canSend} />
          </>
        )}
        {bot && (
          <Pressable onPress={() => Linking.openURL(`https://t.me/${bot}`)} style={{ marginTop: 20, alignSelf: "center", padding: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>
              {t("contact.telegram")} <Text style={{ color: colors.telegram, fontWeight: "700" }}>@{bot}</Text>
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardSafe>
  );
}
