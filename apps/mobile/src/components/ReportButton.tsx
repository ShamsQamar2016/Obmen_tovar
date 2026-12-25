import { MAX_REPORT_TEXT, type TKey } from "@obmen/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { api, type ReportReason } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/plain";
import { colors } from "../lib/theme";
import { KeyboardSafe } from "./KeyboardSafe";
import { Pressable } from "./Pressable";
import { Text, TextInput } from "./Text";
import { Button, s } from "./ui";

const REASONS: ReportReason[] = ["SPAM", "PROHIBITED", "FRAUD", "OFFENSIVE", "OTHER"];

/** «Шикоят қилиш»: эълон, фойдаланувчи ёки шарҳ устидан. Ўзиники бўлса кўринмайди; кирмаган одам аввал киради. */
export function ReportButton({
  target,
  ownerId,
  small = false,
}: {
  target: { itemId: string } | { userId: string } | { reviewId: string };
  /** Шикоят қилинаётган нарсанинг эгаси (ўзиникига тугма кўрсатилмайди). */
  ownerId: string;
  small?: boolean;
}) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (loading || user?.id === ownerId) return null;

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await api.report({ ...target, reason, text: text.trim() || null });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setDone(false);
    setReason(null);
    setText("");
    setError(null);
  }

  return (
    <>
      <Pressable onPress={() => (user ? setOpen(true) : router.push("/login"))} hitSlop={10} accessibilityRole="button" style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
        <Text style={{ color: colors.muted, fontSize: small ? 12 : 14, textDecorationLine: "underline" }}>{plain(t("report.button"))}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
        <KeyboardSafe>
          <View style={{ flex: 1, backgroundColor: "rgba(12,26,36,0.65)", justifyContent: "center", padding: 16 }}>
            <View style={{ backgroundColor: colors.card, borderRadius: 18, maxHeight: "92%" }}>
              <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }} keyboardShouldPersistTaps="handled">
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={[s.h2, { flex: 1 }]}>{t("report.title")}</Text>
                  <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("common.close")}>
                    <Text style={{ fontSize: 22, color: colors.text }}>✕</Text>
                  </Pressable>
                </View>
                {done ? (
                  <>
                    <Text style={{ backgroundColor: colors.greenSoft, color: colors.green, borderRadius: 14, padding: 12, lineHeight: 20 }}>{t("report.sent")}</Text>
                    <Button title={t("common.close")} variant="ghost" onPress={close} />
                  </>
                ) : (
                  <>
                    <Text style={s.muted}>{t("report.hint")}</Text>
                    <View accessibilityRole="radiogroup" style={{ gap: 6 }}>
                      {REASONS.map((r) => {
                        const on = reason === r;
                        return (
                          <Pressable
                            key={r}
                            onPress={() => setReason(r)}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.red : colors.border }}
                          >
                            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.red : colors.borderDeep, alignItems: "center", justifyContent: "center" }}>
                              {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red }} />}
                            </View>
                            <Text style={{ flex: 1, color: colors.text, fontSize: 15 }}>{t(`report.reason.${r}` as TKey)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <TextInput
                      value={text}
                      onChangeText={setText}
                      maxLength={MAX_REPORT_TEXT}
                      multiline
                      placeholder={t("report.text")}
                      placeholderTextColor={colors.faint}
                      style={[s.input, { minHeight: 80, textAlignVertical: "top" }]}
                    />
                    {error && <Text style={{ color: colors.red }}>{error}</Text>}
                    <Button title={t("report.submit")} variant="danger" onPress={submit} loading={busy} disabled={!reason} />
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </KeyboardSafe>
      </Modal>
    </>
  );
}
