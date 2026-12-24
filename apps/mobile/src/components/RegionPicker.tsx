import { REGIONS, districtName, districtOptions, isDistrictOf, regionLabel } from "@obmen/shared";
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/plain";
import { colors } from "../lib/theme";
import { Display } from "./Display";
import { Button } from "./ui";

function Check({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: on ? colors.brand : colors.borderDeep,
        backgroundColor: on ? colors.brand : "#fff",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {on && <Text style={{ color: "#fff", fontSize: 14, fontWeight: "800", lineHeight: 16 }}>✓</Text>}
    </View>
  );
}

/**
 * Бир нечта ҳудудни танлаш (масалан, Тошкент шаҳри + Тошкент вилояти). «Тайёр» босилганда қўлланади.
 * districts берилса, белгиланган ҳудуд остида унинг туманлари чиқади (ҳеч бири белгиланмаса — бутун ҳудуд).
 */
export function RegionPicker({
  value,
  onChange,
  districts,
  wide,
}: {
  value: string[];
  onChange: (v: string[], districts: string[]) => void;
  districts?: string[];
  /** Қидирув панелида: бутун энига. */
  wide?: boolean;
}) {
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(value);
  const [draftD, setDraftD] = useState<string[]>(districts ?? []);
  const nested = districts !== undefined;

  // Тугмадаги матн: туман танланган ҳудуд ўрнига туманлар номи.
  const parts = value.flatMap((r) => {
    const ds = (districts ?? []).filter((d) => isDistrictOf(r, d));
    return ds.length ? ds.map((d) => districtName(r, d, lang)) : [regionLabel(r, lang)];
  });
  const label = !parts.length ? plain(t("home.allRegions")) : parts.length === 1 ? parts[0] : `${parts[0]} +${parts.length - 1}`;
  const toggle = (r: string) => {
    if (draft.includes(r)) {
      setDraft((d) => d.filter((x) => x !== r));
      setDraftD((ds) => ds.filter((x) => !isDistrictOf(r, x)));
    } else setDraft((d) => REGIONS.filter((x) => x === r || d.includes(x)));
  };
  const toggleD = (id: string) => setDraftD((ds) => (ds.includes(id) ? ds.filter((x) => x !== id) : [...ds, id]));
  const apply = () => {
    setOpen(false);
    const ds = draftD.filter((d) => draft.some((r) => isDistrictOf(r, d)));
    if (draft.join(",") !== value.join(",") || ds.join(",") !== (districts ?? []).join(",")) onChange(draft, ds);
  };
  const row = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 11, paddingHorizontal: 4 };

  return (
    <>
      <Pressable
        onPress={() => {
          setDraft(value);
          setDraftD(districts ?? []);
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={t("profile.region")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          alignSelf: wide ? "stretch" : "flex-start",
          justifyContent: "space-between",
          gap: 6,
          paddingHorizontal: 14,
          minHeight: 44,
          borderRadius: 12,
          marginBottom: wide ? 8 : 12,
          backgroundColor: value.length ? colors.brandSoft : "#fff",
          borderWidth: 1,
          borderColor: value.length ? colors.brand : colors.borderDeep,
        }}
      >
        <Text numberOfLines={1} style={{ flexShrink: 1, fontWeight: "600", color: value.length ? colors.brandDark : colors.text }}>{label}</Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>▼</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={apply} statusBarTranslucent>
        <Pressable onPress={apply} style={{ flex: 1, backgroundColor: "rgba(12,26,36,0.55)", justifyContent: "flex-end" }}>
          <Pressable onPress={() => {}} haptic={false} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 20 + insets.bottom, maxHeight: "88%" }}>
            <Display size={21}>{t("profile.region")}</Display>
            <Text style={{ color: colors.muted, marginTop: 4, marginBottom: 8 }}>{t("home.regionsHint")}</Text>
            <Pressable
              onPress={() => {
                setDraft([]);
                setDraftD([]);
              }}
              style={row}
            >
              <Check on={!draft.length} />
              <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{plain(t("home.allRegions"))}</Text>
            </Pressable>
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }}>
              {REGIONS.map((r) => {
                const on = draft.includes(r);
                const opts = nested && on ? districtOptions(r, lang) : [];
                const anyD = opts.some((d) => draftD.includes(d.id));
                return (
                  <View key={r}>
                    <Pressable onPress={() => toggle(r)} style={row} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                      <Check on={on} />
                      <Text style={{ fontSize: 16, color: colors.text, fontWeight: opts.length ? "700" : "400" }}>{regionLabel(r, lang)}</Text>
                    </Pressable>
                    {opts.length > 0 && (
                      <View style={{ marginLeft: 22, paddingLeft: 12, borderLeftWidth: 2, borderColor: colors.brandSoft, marginBottom: 6 }}>
                        <Pressable onPress={() => setDraftD((ds) => ds.filter((x) => !isDistrictOf(r, x)))} style={[row, { paddingVertical: 8 }]}>
                          <Check on={!anyD} />
                          <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{t("home.allDistricts")}</Text>
                        </Pressable>
                        {opts.map((d) => (
                          <Pressable
                            key={d.id}
                            onPress={() => toggleD(d.id)}
                            style={[row, { paddingVertical: 8 }]}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: draftD.includes(d.id) }}
                          >
                            <Check on={draftD.includes(d.id)} />
                            <Text style={{ fontSize: 15, color: colors.text }}>{d.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
            <Button title={t("home.regionsDone")} onPress={apply} style={{ marginTop: 12 }} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
