import { CATEGORIES, MAX_PHOTOS, REGIONS, regionLabel, type Item } from "@obmen/shared";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { api, type ItemInput } from "../lib/api";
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
  const [city, setCity] = useState<string>(initial?.city ?? user?.city ?? "");
  const [wants, setWants] = useState(initial?.wants ?? "");
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });
    if (res.canceled) return;
    setUploading(true);
    try {
      for (const a of res.assets.slice(0, MAX_PHOTOS - photos.length)) {
        const type = a.mimeType ?? "image/jpeg";
        const name = a.fileName ?? `photo.${type.split("/")[1] ?? "jpg"}`;
        const up = await api.upload({ uri: a.uri, name, type });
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
      await onSubmit({ title: title.trim(), description, category, city, wants: wants.trim() || null, photos });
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
        {photos.length < MAX_PHOTOS && (
          <Pressable onPress={pick} disabled={uploading} style={{ width: 90, height: 90, borderRadius: 12, borderWidth: 2, borderStyle: "dashed", borderColor: "#d6d3d1", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 24 }}>{uploading ? "⏳" : "📷"}</Text>
            <Text style={[s.muted, { fontSize: 11 }]}>{uploading ? t("form.uploading") : t("form.addPhoto")}</Text>
          </Pressable>
        )}
      </ScrollView>

      <Field label={t("form.title")} value={title} onChangeText={setTitle} maxLength={100} placeholder={t("form.titlePlaceholder")} />
      <Chips label={t("form.category")} value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.icon} ${t(`cat.${c.id}`)}` }))} />
      <Chips label={t("form.region")} value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: regionLabel(r, lang) }))} />
      <Field label={t("form.description")} value={description} onChangeText={setDescription} multiline maxLength={3000} placeholder={t("form.descriptionPlaceholder")} />
      <Field label={t("form.wants")} value={wants} onChangeText={setWants} maxLength={300} placeholder={t("form.wantsPlaceholder")} hint={t("form.wantsHint")} />
      <Button title={submitLabel} onPress={submit} loading={saving} disabled={uploading} style={{ marginTop: 4, backgroundColor: colors.brand }} />
    </View>
  );
}
