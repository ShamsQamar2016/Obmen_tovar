import { REGIONS, regionLabel } from "@obmen/shared";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Button } from "./ui";

function Check({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: on ? colors.brand : "#d6d3d1",
        backgroundColor: on ? colors.brand : "#fff",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {on && <Text style={{ color: "#fff", fontSize: 14, fontWeight: "800", lineHeight: 16 }}>✓</Text>}
    </View>
  );
}

/** Бир нечта ҳудудни танлаш (масалан, Тошкент шаҳри + Тошкент вилояти). «Тайёр» босилганда қўлланади. */
export function RegionPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(value);

  const label = !value.length
    ? t("home.allRegions")
    : value.length === 1
      ? `📍 ${regionLabel(value[0], lang)}`
      : `📍 ${regionLabel(value[0], lang)} +${value.length - 1}`;
  const toggle = (r: string) => setDraft((d) => (d.includes(r) ? d.filter((x) => x !== r) : REGIONS.filter((x) => x === r || d.includes(x))));
  const apply = () => {
    setOpen(false);
    if (draft.join(",") !== value.join(",")) onChange(draft);
  };
  const row = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 11, paddingHorizontal: 4 };

  return (
    <>
      <Pressable
        onPress={() => {
          setDraft(value);
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={t("profile.region")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 999,
          marginBottom: 12,
          backgroundColor: value.length ? colors.brandSoft : "#f5f5f4",
          borderWidth: 1,
          borderColor: value.length ? colors.brand : "#e7e5e4",
        }}
      >
        <Text style={{ fontWeight: "600", color: value.length ? colors.brandDark : colors.text }}>{label}</Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>▼</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={apply} statusBarTranslucent>
        <Pressable onPress={apply} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, maxHeight: "85%" }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>{t("profile.region")}</Text>
            <Text style={{ color: colors.muted, marginTop: 4, marginBottom: 8 }}>{t("home.regionsHint")}</Text>
            <Pressable onPress={() => setDraft([])} style={row}>
              <Check on={!draft.length} />
              <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{t("home.allRegions")}</Text>
            </Pressable>
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
            <ScrollView style={{ flexGrow: 0 }}>
              {REGIONS.map((r) => (
                <Pressable key={r} onPress={() => toggle(r)} style={row} accessibilityRole="checkbox" accessibilityState={{ checked: draft.includes(r) }}>
                  <Check on={draft.includes(r)} />
                  <Text style={{ fontSize: 16, color: colors.text }}>{regionLabel(r, lang)}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Button title={t("home.regionsDone")} onPress={apply} style={{ marginTop: 12 }} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
