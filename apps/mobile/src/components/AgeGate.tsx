import { useState } from "react";
import { Alert, Linking, Modal, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Display } from "./Display";
import { legalUrl } from "./LegalLinks";
import { Button } from "./ui";

/** Платформа 16 ёшдан катталар учун: кирган, лекин ҳали тасдиқламаган фойдаланувчидан бир марта сўралади. */
export function AgeGate() {
  const { user, setUser, signOut } = useAuth();
  const { t, lang } = useI18n();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const visible = !!user && !user.ageConfirmed;

  async function confirm() {
    setBusy(true);
    try {
      setUser(await api.updateMe({ ageConfirmed: true }));
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: "rgba(12,26,36,0.65)", justifyContent: "center", padding: 20 }}>
        <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 20, gap: 12 }}>
          <Display size={21}>{t("age.title")}</Display>
          <Text style={{ color: colors.text, lineHeight: 21 }}>{t("age.text")}</Text>
          <Pressable
            onPress={() => setChecked((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.borderDeep }}
          >
            <View
              style={{
                width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.brand,
                backgroundColor: checked ? colors.brand : colors.card, alignItems: "center", justifyContent: "center",
              }}
            >
              {checked && <Text style={{ color: "#fff", fontWeight: "900" }}>✓</Text>}
            </View>
            <Text style={{ flex: 1, fontWeight: "600", color: colors.text, lineHeight: 20 }}>{t("age.check")}</Text>
          </Pressable>
          <Pressable onPress={() => Linking.openURL(legalUrl("terms", lang))}>
            <Text style={{ color: colors.brandDark, textDecorationLine: "underline" }}>{t("age.terms")}</Text>
          </Pressable>
          <Button title={t("age.continue")} onPress={confirm} disabled={!checked} loading={busy} />
          <Text style={{ color: colors.muted, textAlign: "center" }}>{t("age.under")}</Text>
          <Button title={t("profile.logout")} variant="ghost" onPress={() => void signOut()} />
        </View>
      </View>
    </Modal>
  );
}
