import { CATEGORIES, MAX_PHOTOS, REGIONS, categoryIcon, districtOptions, isFreeOnlyCategory, regionLabel, type Item } from "@obmen/shared";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { shrinkPhoto } from "../lib/image";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { api, type AiDescribeResult, type ItemInput } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Button, Chips, Field, s } from "./ui";

export function ItemForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Item;
  submitLabel: string;
  onSubmit: (data: ItemInput) => Promise<void>;
}) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState<string>(initial?.category ?? "");
  const [city, setCityRaw] = useState<string>(initial?.city ?? user?.city ?? "");
  const [district, setDistrict] = useState<string>(initial?.district ?? "");
  const setCity = (c: string) => {
    setCityRaw(c);
    setDistrict("");
  };
  const districts = districtOptions(city, lang);
  const [freeChoice, setFree] = useState(initial?.free ?? false);
  // Уй ҳайвонлари фақат текинга ҳадя қилинади.
  const freeOnly = isFreeOnlyCategory(category);
  const free = freeChoice || freeOnly;
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  // Тугма доим кўринади; фақат сервер аниқ «AI ўчиқ» деса яширинади (интернет узилса ҳам йўқолиб қолмасин).
  const [aiOn, setAiOn] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiDescribeResult | null>(null);

  useEffect(() => {
    api.config().then((c) => setAiOn(c.ai !== false)).catch(() => {});
  }, []);

  /** Расмдан AI ёзиб беради: ном, тоифа, тавсиф. */
  async function aiFill() {
    setAiBusy(true);
    setAiError(null);
    try {
      const r = await api.aiDescribe(photos.slice(0, 3));
      setTitle(r.title);
      setCategory(r.category);
      setDescription(r.description);
      setAiResult(r);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setAiBusy(false);
    }
  }

  /** Расм қўшиш: камерадан суратга олиш ёки галереядан танлаш. */
  async function pick(source: "camera" | "gallery") {
    const left = MAX_PHOTOS - photos.length;
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert(t("form.cameraDenied"));
      // Сифатни бу ерда туширмаймиз: расм юборишдан олдин бир марта кичрайтирилади (shrinkPhoto).
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
    } else {
      res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: left,
        quality: 1,
      });
    }
    if (res.canceled) return;
    setUploading(true);
    try {
      for (const a of res.assets.slice(0, left)) {
        const up = await api.upload(await shrinkPhoto(a));
        setPhotos((p) => [...p, up.absoluteUrl]);
      }
    } catch (e) {
      Alert.alert(t("form.uploadFailed"), e instanceof Error ? e.message : "");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (title.trim().length < 3) return Alert.alert(t("form.titleTooShort"));
    if (!category || !city) return Alert.alert(t("form.needCategoryRegion"));
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), description, category, city, district: district || null, wants: null, free, photos });
    } catch (e) {
      Alert.alert(t("form.saveFailed"), e instanceof Error ? e.message : "");
      setSaving(false);
    }
  }

  return (
    <View>
      <Text style={s.label}>{t("form.photos", { n: photos.length, max: MAX_PHOTOS })}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginBottom: 16 }}>
        {photos.map((p, i) => (
          <View key={p}>
            <Image source={{ uri: p }} style={{ width: 90, height: 90, borderRadius: 12 }} />
            {i === 0 && <Text style={{ position: "absolute", bottom: 4, left: 4, backgroundColor: "#0009", color: "#fff", fontSize: 10, paddingHorizontal: 4, borderRadius: 4 }}>{t("form.mainPhoto")}</Text>}
            <Pressable onPress={() => setPhotos((ps) => ps.filter((x) => x !== p))} style={{ position: "absolute", top: 4, right: 4, backgroundColor: "#0009", borderRadius: 999, paddingHorizontal: 6 }}>
              <Text style={{ color: "#fff" }}>✕</Text>
            </Pressable>
          </View>
        ))}
        {photos.length < MAX_PHOTOS &&
          (uploading ? (
            <View style={tile.box}>
              <ActivityIndicator color={colors.brand} />
              <Text style={[s.muted, { fontSize: 11, marginTop: 6 }]}>{t("form.uploading")}</Text>
            </View>
          ) : (
            <>
              <Pressable onPress={() => void pick("camera")} accessibilityRole="button" style={({ pressed }) => [tile.box, pressed && tile.pressed]}>
                <Text style={{ fontSize: 24 }}>📷</Text>
                <Text style={[s.muted, { fontSize: 11 }]}>{t("form.camera")}</Text>
              </Pressable>
              <Pressable onPress={() => void pick("gallery")} accessibilityRole="button" style={({ pressed }) => [tile.box, pressed && tile.pressed]}>
                <Text style={{ fontSize: 24 }}>🖼️</Text>
                <Text style={[s.muted, { fontSize: 11 }]}>{t("form.gallery")}</Text>
              </Pressable>
            </>
          ))}
      </ScrollView>

      {aiOn && (
        <View style={ai.panel}>
          <Pressable
            onPress={() => void aiFill()}
            disabled={aiBusy || uploading || photos.length === 0}
            accessibilityRole="button"
            style={({ pressed }) => [ai.btn, (aiBusy || uploading || photos.length === 0) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
          >
            {aiBusy && <ActivityIndicator color="#fff" size="small" />}
            <Text style={ai.btnText}>{aiBusy ? t("ai.working") : t("ai.fill")}</Text>
          </Pressable>
          <Text style={[s.muted, { marginTop: 8 }]}>
            {photos.length === 0 ? t("ai.needPhoto") : aiResult ? t("ai.filled") : t("ai.fillHint")}
          </Text>
          {aiError && <Text style={ai.error}>{aiError}</Text>}
          {aiResult && <AiMatches result={aiResult} />}
        </View>
      )}

      <Field label={t("form.title")} value={title} onChangeText={setTitle} maxLength={100} placeholder={t("form.titlePlaceholder")} />
      <Chips label={t("form.category")} value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.icon} ${t(`cat.${c.id}`)}` }))} />
      <Chips label={t("form.region")} value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: regionLabel(r, lang) }))} />
      {districts.length > 0 && (
        <Chips label={t("form.district")} value={district} onChange={setDistrict} options={districts.map((d) => ({ value: d.id, label: d.label }))} />
      )}
      <Field label={t("form.description")} value={description} onChangeText={setDescription} multiline maxLength={3000} placeholder={t("form.descriptionPlaceholder")} />
      <Pressable
        onPress={() => !freeOnly && setFree((v) => !v)}
        disabled={freeOnly}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: free }}
        style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", padding: 14, marginBottom: 14, borderRadius: 14, borderWidth: free ? 2 : 1, borderColor: free ? "#fb7185" : colors.border, backgroundColor: free ? "#fff1f2" : "#fff" }}
      >
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: free ? "#f43f5e" : "#a8a29e", backgroundColor: free ? "#f43f5e" : "#fff", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
          {free && <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15, lineHeight: 17 }}>✓</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "700", fontSize: 15, color: colors.text }}>{t("form.free")}</Text>
          <Text style={{ color: "#57534e", marginTop: 2, lineHeight: 19 }}>{t(freeOnly ? "form.petsFreeOnly" : "form.freeHint")}</Text>
        </View>
      </Pressable>
      <Button title={submitLabel} onPress={submit} loading={saving} disabled={uploading} style={{ marginTop: 4, backgroundColor: colors.brand }} />
    </View>
  );
}

/** AI таклифлари: сайтдаги мос эълонлар. Эълон очилса, орқага қайтганда форма сақланиб қолади. */
function AiMatches({ result }: { result: AiDescribeResult }) {
  const { t } = useI18n();
  const { wantedBy, forYou } = result.matches;
  return (
    <View style={{ marginTop: 14, gap: 14 }}>
      <MatchList title={t("ai.wantedBy")} items={wantedBy} />
      <MatchList title={t("ai.forYou")} items={forYou} />
      <Text style={[s.muted, { fontSize: 12 }]}>{wantedBy.length + forYou.length === 0 ? t("ai.noMatches") : t("ai.matchesHint")}</Text>
    </View>
  );
}

function MatchList({ title, items }: { title: string; items: Item[] }) {
  const { t } = useI18n();
  if (!items.length) return null;
  return (
    <View>
      <Text style={ai.heading}>{title}</Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        {items.map((i) => (
          <Pressable key={i.id} onPress={() => router.push(`/items/${i.id}`)} style={({ pressed }) => [ai.match, pressed && { borderColor: colors.brand }]}>
            {i.photos[0] ? (
              <Image source={{ uri: i.photos[0] }} style={ai.thumb} />
            ) : (
              <View style={[ai.thumb, { alignItems: "center", justifyContent: "center", backgroundColor: "#f5f5f4" }]}>
                <Text style={{ fontSize: 22 }}>{categoryIcon(i.category)}</Text>
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>{i.title}</Text>
              <Text numberOfLines={1} style={[s.muted, { fontSize: 12 }]}>{i.owner.name}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const tile = StyleSheet.create({
  box: { width: 90, height: 90, borderRadius: 12, borderWidth: 2, borderStyle: "dashed", borderColor: "#d6d3d1", alignItems: "center", justifyContent: "center" },
  pressed: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
});

const ai = StyleSheet.create({
  panel: { marginBottom: 16, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#c7d2fe", backgroundColor: "#eef2ff" },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.brand },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  error: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: "#fef2f2", color: "#b91c1c", fontSize: 13 },
  heading: { fontSize: 14, fontWeight: "700", color: "#44403c" },
  match: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  thumb: { width: 48, height: 48, borderRadius: 10 },
});
