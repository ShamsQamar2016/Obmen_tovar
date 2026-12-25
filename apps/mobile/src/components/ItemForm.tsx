import {
  CATEGORIES,
  CONDITIONS,
  CURRENCIES,
  MAX_PHOTOS,
  MAX_PRICE,
  REGIONS,
  RENT_PERIODS,
  THUMB,
  districtOptions,
  isFreeOnlyCategory,
  isPricedKind,
  regionLabel,
  thumb,
  type Condition,
  type Currency,
  type Item,
  type ItemKind,
  type RentPeriod,
  type TKey,
} from "@obmen/shared";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { shrinkPhoto } from "../lib/image";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { Art } from "./Art";
import { GalleryIcon } from "./Icons";
import { Pressable } from "./Pressable";
import { api, type AiDescribeResult, type ItemInput } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/plain";
import { colors } from "../lib/theme";
import { Button, Chips, Field, s } from "./ui";

export function ItemForm({
  initial,
  initialKind,
  submitLabel,
  onSubmit,
}: {
  initial?: Item;
  /** Янги эълонда олдиндан танланган тур (масалан, «Сотув» бўлимидан келганда). */
  initialKind?: ItemKind;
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
  const [kindSel, setKindSel] = useState<ItemKind>(initial?.kind ?? (initial?.free ? "free" : (initialKind ?? "swap")));
  // Уй ҳайвонлари фақат текинга ҳадя қилинади.
  const freeOnly = isFreeOnlyCategory(category);
  const kind: ItemKind = freeOnly ? "free" : kindSel;
  const free = kind === "free";
  const priced = isPricedKind(kind);
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : "");
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? "UZS");
  const [negotiable, setNegotiable] = useState(initial?.negotiable ?? false);
  const [rentPeriod, setRentPeriod] = useState<RentPeriod>(initial?.rentPeriod ?? "month");
  const [condition, setCondition] = useState<Condition | "">(initial?.condition ?? "");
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
    const digits = price.replace(/\D/g, "");
    const priceNum = digits ? Number(digits) : null;
    if (priced && priceNum === null && !negotiable) return Alert.alert(t("form.needPrice"));
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description,
        category,
        city,
        district: district || null,
        wants: null,
        free,
        kind,
        price: priced ? priceNum : null,
        currency,
        negotiable: priced && negotiable,
        rentPeriod: kind === "rent" ? rentPeriod : null,
        condition: condition || null,
        photos,
      });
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
            {i === 0 && <Text style={{ position: "absolute", bottom: 4, left: 4, backgroundColor: "rgba(12,26,36,0.6)", color: "#fff", fontSize: 10, paddingHorizontal: 4, borderRadius: 4 }}>{t("form.mainPhoto")}</Text>}
            <Pressable onPress={() => setPhotos((ps) => ps.filter((x) => x !== p))} style={{ position: "absolute", top: 4, right: 4, backgroundColor: "rgba(12,26,36,0.6)", borderRadius: 999, paddingHorizontal: 6 }}>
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
                <Art id="camera" size={54} />
                <Text style={[s.muted, { fontSize: 11 }]}>{t("form.camera")}</Text>
              </Pressable>
              <Pressable onPress={() => void pick("gallery")} accessibilityRole="button" style={({ pressed }) => [tile.box, pressed && tile.pressed]}>
                <GalleryIcon />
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
      <Chips label={t("form.category")} value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.id, label: t(`cat.${c.id}`), art: c.id }))} />
      <Chips label={t("form.region")} value={city} onChange={setCity} options={REGIONS.map((r) => ({ value: r, label: regionLabel(r, lang) }))} />
      {districts.length > 0 && (
        <Chips label={t("form.district")} value={district} onChange={setDistrict} options={districts.map((d) => ({ value: d.id, label: d.label }))} />
      )}
      <Field label={t("form.description")} value={description} onChangeText={setDescription} multiline maxLength={3000} placeholder={t("form.descriptionPlaceholder")} />
      <Chips
        label={t("form.condition")}
        value={condition}
        onChange={(v) => setCondition(v)}
        options={CONDITIONS.map((c) => ({ value: c, label: t(`cond.${c}` as TKey) }))}
      />

      <Text style={s.label}>{t("form.kind")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
        {(["swap", "sale", "rent", "free"] as const).map((k) => {
          const on = kind === k;
          const off = freeOnly && k !== "free";
          return (
            <Pressable
              key={k}
              onPress={() => !off && setKindSel(k)}
              disabled={off}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: off }}
              style={[kindStyle.box, on && { borderColor: colors.ink, borderWidth: 2, paddingVertical: 6, paddingHorizontal: 7 }, off && { opacity: 0.4 }]}
            >
              <Art id={k} size={52} />
              <Text style={{ flexShrink: 1, fontWeight: "600", fontSize: 14, color: colors.text }}>{plain(t(KIND_LABEL[k]))}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[s.muted, { marginBottom: 14, lineHeight: 19 }]}>{t(freeOnly ? "form.petsFreeOnly" : KIND_HINT[kind])}</Text>

      {priced && (
        <View style={kindStyle.pricePanel}>
          <Field
            label={t(kind === "rent" ? "form.rentPrice" : "form.price")}
            value={price ? Number(price).toLocaleString("ru-RU") : ""}
            onChangeText={(v) => setPrice(v.replace(/\D/g, "").slice(0, String(MAX_PRICE).length))}
            keyboardType="number-pad"
            placeholder={t("form.pricePlaceholder")}
          />
          <Chips
            label={t("form.currency")}
            value={currency}
            onChange={(v) => v && setCurrency(v)}
            options={CURRENCIES.map((c) => ({ value: c, label: t(c === "USD" ? "form.currencyUSD" : "form.currencyUZS") }))}
          />
          {kind === "rent" && (
            <Chips
              label={t("form.rentPeriod")}
              value={rentPeriod}
              onChange={(v) => v && setRentPeriod(v)}
              options={RENT_PERIODS.map((p) => ({ value: p, label: t(`rent.opt.${p}` as TKey) }))}
            />
          )}
          <Pressable
            onPress={() => setNegotiable((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: negotiable }}
            style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}
          >
            <View style={[kindStyle.check, negotiable && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
              {negotiable && <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15, lineHeight: 17 }}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600", fontSize: 15, color: colors.text }}>{t("form.negotiable")}</Text>
              <Text style={{ color: colors.muted, marginTop: 2, lineHeight: 19 }}>{t("form.negotiableHint")}</Text>
            </View>
          </Pressable>
        </View>
      )}
      <Button title={submitLabel} onPress={submit} loading={saving} disabled={uploading} style={{ marginTop: 6 }} />
    </View>
  );
}

const KIND_LABEL = { swap: "form.kindSwap", sale: "form.kindSale", rent: "form.kindRent", free: "form.kindFree" } as const;
const KIND_HINT = { swap: "form.kindSwapHint", sale: "form.kindSaleHint", rent: "form.kindRentHint", free: "form.freeHint" } as const;

const kindStyle = StyleSheet.create({
  box: { flexBasis: "47%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  pricePanel: { padding: 14, marginBottom: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.faint, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginTop: 1 },
});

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
              <Image source={{ uri: thumb(i.photos[0], THUMB.small) }} style={ai.thumb} />
            ) : (
              <View style={[ai.thumb, { alignItems: "center", justifyContent: "center", backgroundColor: colors.pad }]}>
                <Art id={i.category} size={40} />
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
  box: { width: 90, height: 90, borderRadius: 12, borderWidth: 2, borderStyle: "dashed", borderColor: colors.borderDeep, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  pressed: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
});

const ai = StyleSheet.create({
  panel: { marginBottom: 16, padding: 14, borderRadius: 22, backgroundColor: colors.brandSoft },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 16, minHeight: 48, borderRadius: 999, backgroundColor: colors.brand },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  error: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.clipSoft, color: colors.red, fontSize: 13 },
  heading: { fontSize: 14, fontWeight: "700", color: colors.body },
  match: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  thumb: { width: 48, height: 48, borderRadius: 10 },
});
