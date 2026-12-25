import { LANGS, LANG_NAMES, THUMB, offerStatusKey, thumb, type CloseReason, type Item, type ItemDeal, type ItemStatus, type OfferStatus } from "@obmen/shared";
import { router } from "expo-router";
import { ActivityIndicator, Image, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { Text, TextInput } from "./Text";
import { Pressable } from "./Pressable";
import { Art, TILES } from "./Art";
import { Display } from "./Display";
import { KindTag } from "./KindTag";
import { useI18n } from "../lib/i18n";
import { plain } from "../lib/plain";
import { colors, radius } from "../lib/theme";

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "ghost" | "danger" | "telegram";
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: colors.ink, ghost: colors.card, danger: colors.card, telegram: colors.telegram }[variant];
  const fg = { primary: "#fff", ghost: colors.text, danger: colors.red, telegram: "#fff" }[variant];
  const border = variant === "ghost" ? colors.border : variant === "danger" ? colors.redLine : bg;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{plain(title)}</Text>}
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={s.center}>
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <View style={s.center}>
      <Text style={{ color: colors.red, textAlign: "center", marginBottom: 12 }}>{message}</Text>
      {onRetry && <Button title={t("common.retry")} variant="ghost" onPress={onRetry} />}
    </View>
  );
}

/** «Топилмади»: ўчирилган эълон ёки эски ҳавола. Бош саҳифага қайтиш тугмаси билан. */
export function NotFoundView({ title, text }: { title?: string; text?: string }) {
  const { t } = useI18n();
  return (
    <View style={s.empty}>
      <Art id="other" size={170} />
      <Display size={21} style={s.emptyTitle}>{title ?? t("notFound.title")}</Display>
      <Text style={s.emptyText}>{text ?? t("notFound.text")}</Text>
      <View style={{ marginTop: 16 }}>
        <Button title={t("notFound.home")} onPress={() => router.replace("/")} />
      </View>
    </View>
  );
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <View style={s.empty}>
      <Art id="all" size={170} />
      <Display size={21} style={s.emptyTitle}>{title}</Display>
      {text && <Text style={s.emptyText}>{text}</Text>}
      {children && <View style={{ marginTop: 16 }}>{children}</View>}
    </View>
  );
}

const offerColors: Record<OfferStatus, [string, string]> = {
  PENDING: [colors.amberSoft, colors.amber],
  ACCEPTED: [colors.blueSoft, colors.blue],
  REJECTED: [colors.graySoft, colors.gray],
  CANCELLED: [colors.graySoft, colors.gray],
  COMPLETED: [colors.greenSoft, colors.green],
};
const itemColors: Record<ItemStatus, [string, string]> = {
  ACTIVE: [colors.greenSoft, colors.green],
  RESERVED: [colors.blueSoft, colors.blue],
  HIDDEN: [colors.graySoft, colors.gray],
  DELETED: [colors.graySoft, colors.gray],
  REMOVED: [colors.clipSoft, colors.red],
  PENDING: [colors.amberSoft, colors.amber],
};

function Badge({ label, pair }: { label: string; pair: [string, string] }) {
  return (
    <View style={[s.badge, { backgroundColor: pair[0], maxWidth: "100%" }]}>
      <Text style={{ color: pair[1], fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}
/** closeReason бор бўлса (тизим ўзи ёпган) — «Рад этилган» эмас, «Ёпилган». */
export function OfferBadge({ status, closeReason }: { status: OfferStatus; closeReason?: CloseReason | null }) {
  const { t } = useI18n();
  return <Badge label={t(offerStatusKey({ status, closeReason }))} pair={offerColors[status]} />;
}
export function ItemBadge({ status, deal }: { status: ItemStatus; deal?: ItemDeal | null }) {
  const { t } = useI18n();
  if (status === "RESERVED" && deal) {
    // Шерик тасдиқлагунча кулранг; шерик тасдиқлагач ёрқин (энди навбат сизда).
    if (deal.partnerConfirmed) return <Badge label={t("deal.partnerConfirmed")} pair={[colors.sky, "#fff"]} />;
    return <Badge label={t(deal.meConfirmed ? "deal.waitPartner" : "deal.noneConfirmed")} pair={[colors.graySoft, colors.gray]} />;
  }
  return <Badge label={t(`itemStatus.${status}`)} pair={itemColors[status]} />;
}

/** Буюм саҳифасида, расм ўртасида: келишилган алмашув ҳолати (фақат эгасига). */
export function DealOverlay({ deal }: { deal: ItemDeal }) {
  const { t } = useI18n();
  const bright = deal.partnerConfirmed;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <View style={{ backgroundColor: bright ? "rgba(18,87,176,0.94)" : "rgba(12,26,36,0.86)", borderRadius: 16, paddingVertical: 12, paddingHorizontal: 18, maxWidth: 320 }}>
        <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700", textAlign: "center", lineHeight: 23 }}>
          {t(bright ? "deal.partnerConfirmed" : deal.meConfirmed ? "deal.waitPartner" : "deal.noneConfirmed")}
        </Text>
      </View>
    </View>
  );
}

/** «🎁 Текин» белгиси: текинга бериладиган буюм. */
export function FreeBadge({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <KindTag kind="free" label={plain(label)} style={style} />
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url: string | null; size?: number }) {
  if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: colors.brand, fontWeight: "700", fontSize: size * 0.42 }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

/** Эълон расми, кичрайтирилган (`small`: 60px гача белгилар); расм қўйилмаган бўлса, тоифасининг буюми. */
export function ItemPhoto({ item, small = false, style }: { item: Item; small?: boolean; style: object }) {
  if (item.photos[0]) return <Image source={{ uri: thumb(item.photos[0], small ? THUMB.small : THUMB.card) }} style={[{ backgroundColor: colors.pad }, style]} resizeMode="cover" />;
  // Иловадаги расмнинг ўз ўлчами бор, шунинг учун жойни ташқаридаги қути белгилайди.
  return (
    <View style={[{ backgroundColor: colors.pad, overflow: "hidden" }, style]}>
      <Image source={TILES[item.category] ?? TILES.other} fadeDuration={0} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
    </View>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.faint} {...props} style={[s.input, props.multiline && { minHeight: 90, textAlignVertical: "top" }, props.style]} />
      {hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

/** Горизонтал чиплар — категория ва ҳудуд танлаш учун. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: T; label: string; art?: string }[];
  value: T | "";
  onChange: (v: T | "") => void;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(active ? "" : o.value)} style={[s.chip, o.art ? s.chipArt : null, active && s.chipActive]}>
              {o.art ? <Art id={o.art} size={34} /> : null}
              <Text style={{ color: active ? "#fff" : colors.text, fontSize: 14, fontWeight: active ? "600" : "500" }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Тил танлаш: тўртта тугма, ҳар бир тил ўз номи билан. */
export function LangPicker({ style }: { style?: ViewStyle }) {
  const { lang, setLang, t } = useI18n();
  return (
    <View style={style}>
      <Text style={s.label}>{t("common.language")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {LANGS.map((l) => (
          <Pressable
            key={l}
            onPress={() => setLang(l)}
            accessibilityRole="button"
            accessibilityState={{ selected: l === lang }}
            style={[s.chip, l === lang && s.chipActive]}
          >
            <Text style={{ color: l === lang ? "#fff" : colors.text, fontSize: 14 }}>{LANG_NAMES[l]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { borderRadius: 999, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", minHeight: 48 },
  btnText: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  empty: { alignItems: "center", paddingHorizontal: 28, paddingVertical: 32 },
  emptyTitle: { marginTop: 14, textAlign: "center" },
  emptyText: { color: colors.muted, textAlign: "center", marginTop: 4 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  label: { fontSize: 14, fontWeight: "600", color: colors.body, marginBottom: 6 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 4 },
  input: { borderWidth: 1, borderColor: colors.borderDeep, backgroundColor: "#fff", borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: colors.text },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  chipArt: { paddingLeft: 9, paddingVertical: 5 },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius.lg },
  h1: { fontWeight: "600", fontSize: 26, lineHeight: 31, letterSpacing: -0.5, color: colors.text },
  h2: { fontWeight: "600", fontSize: 21, lineHeight: 26, letterSpacing: -0.4, color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
});
