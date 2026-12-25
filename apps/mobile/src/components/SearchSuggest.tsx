import { THUMB, regionLabel, thumb as smallPhoto, type TKey } from "@obmen/shared";
import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Image, Keyboard, View, type TextInput as RNTextInput } from "react-native";
import { Text, TextInput } from "./Text";
import Svg, { Circle, Path } from "react-native-svg";
import { Pressable } from "./Pressable";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { Art } from "./Art";
import { s } from "./ui";

type Data = Awaited<ReturnType<typeof api.suggest>>;

/** Номдаги ёзилган қисмни қалин қилади (бошида ёки сўз бошида бўлса). */
function Highlight({ text, q }: { text: string; q: string }) {
  const low = text.toLowerCase();
  const needle = q.trim().toLowerCase();
  let at = low.startsWith(needle) ? 0 : low.indexOf(` ${needle}`);
  if (at > 0) at += 1;
  if (!needle || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Text style={{ fontWeight: "800", color: colors.text }}>{text.slice(at, at + needle.length)}</Text>
      {text.slice(at + needle.length)}
    </>
  );
}

/** Қидирув майдони: ҳарф ёзилгани сари остида мос эълонлар ва тоифалар чиқади («т» → «те» → «теле»). */
export function SearchSuggest({
  value,
  onChange,
  onSubmit,
  onPickCategory,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  onPickCategory: (id: string) => void;
}) {
  const { t, lang } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  /** Рўйхат фақат аниқ ёпилганда (танланганда, Enter) яширинади; янги ҳарф ёзилса яна очилади. */
  const [closed, setClosed] = useState(false);
  const input = useRef<ComponentRef<typeof RNTextInput>>(null);
  const q = value.trim();

  useEffect(() => {
    // Майдон бўш бўлса рўйхат кўрсатилмайди (show q'га қарайди), сўров ҳам юборилмайди.
    if (!q) return;
    let alive = true;
    const timer = setTimeout(() => {
      api
        .suggest(q)
        .then((d) => alive && setData(d))
        .catch(() => {});
    }, 150);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q]);

  const close = () => {
    setClosed(true);
    input.current?.blur();
    Keyboard.dismiss();
  };
  const show = !closed && !!q && !!data;
  const row = { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingHorizontal: 12, paddingVertical: 8 };
  const thumb = { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.pad, alignItems: "center" as const, justifyContent: "center" as const };

  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
       <View style={{ flex: 1 }}>
        <TextInput
          ref={input}
          value={value}
          onChangeText={(v) => {
            onChange(v);
            setClosed(false);
            if (!v.trim()) onSubmit("");
          }}
          onFocus={() => setClosed(false)}
          onSubmitEditing={() => {
            onSubmit(q);
            close();
          }}
          returnKeyType="search"
          placeholder={t("search.placeholder")}
          placeholderTextColor={colors.faint}
          style={[s.input, { height: 50, paddingRight: 40, borderRadius: 18, borderColor: colors.borderDeep }]}
        />
        {value ? (
          <Pressable
            onPress={() => {
              onChange("");
              onSubmit("");
            }}
            accessibilityLabel={t("search.clear")}
            hitSlop={8}
            style={{ position: "absolute", right: 10, top: 0, bottom: 0, justifyContent: "center" }}
          >
            <Text style={{ fontSize: 20, color: colors.muted }}>×</Text>
          </Pressable>
        ) : null}
       </View>
        <Pressable
          onPress={() => {
            onSubmit(q);
            close();
          }}
          accessibilityRole="button"
          accessibilityLabel={t("home.search")}
          style={({ pressed }) => ({ width: 54, height: 50, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.brandDark : colors.brand })}
        >
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round">
            <Circle cx={10.5} cy={10.5} r={6.5} />
            <Path d="m20 20-4.6-4.6" />
          </Svg>
        </Pressable>
      </View>
      {show && (
        <View style={[s.card, { marginTop: 6, paddingVertical: 4, overflow: "hidden" }]}>
          {data!.categories.map((id) => (
            <Pressable
              key={`c-${id}`}
              onPress={() => {
                close();
                onChange("");
                onSubmit("");
                onPickCategory(id);
              }}
              style={({ pressed }) => [row, pressed && { backgroundColor: colors.brandSoft }]}
            >
              <View style={thumb}>
                <Art id={id} size={36} />
              </View>
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, color: colors.text, fontWeight: "600" }}>
                <Highlight text={t(`cat.${id}` as TKey)} q={q} />
              </Text>
              <Text style={[s.muted, { fontSize: 12 }]}>{t("search.category")}</Text>
            </Pressable>
          ))}
          {data!.items.map((it) => (
            <Pressable
              key={it.id}
              onPress={() => {
                router.push(`/items/${it.id}`);
                close();
              }}
              style={({ pressed }) => [row, pressed && { backgroundColor: colors.brandSoft }]}
            >
              {it.photo ? (
                <Image source={{ uri: smallPhoto(it.photo, THUMB.small) }} style={thumb} />
              ) : (
                <View style={thumb}>
                  <Art id={it.category} size={34} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 15, color: colors.body }}>
                  <Highlight text={it.title} q={q} />
                </Text>
                <Text numberOfLines={1} style={[s.muted, { fontSize: 12 }]}>{regionLabel(it.city, lang)}</Text>
              </View>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              onSubmit(q);
              close();
            }}
            style={({ pressed }) => [row, { borderTopWidth: 1, borderTopColor: colors.border }, pressed && { backgroundColor: colors.brandSoft }]}
          >
            <Text style={{ color: colors.brandDark, fontWeight: "700", fontSize: 14 }}>{t("search.all", { q })}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
