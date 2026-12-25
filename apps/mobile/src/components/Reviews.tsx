import { MAX_REVIEW_TEXT, formatDate, type Offer, type RatingSummary, type Review, type TKey } from "@obmen/shared";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text, TextInput } from "./Text";
import { Pressable } from "./Pressable";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";
import { ReportButton } from "./ReportButton";
import { Avatar, Button, s } from "./ui";

const GOLD = "#b98d4c";
const GREY = colors.borderDeep;

/** Юлдузчалар (фақат кўрсатиш), яримта қийматлар яхлитланади. */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <Text style={{ fontSize: size, letterSpacing: 1 }} accessibilityLabel={`${value} / 5`}>
      <Text style={{ color: GOLD }}>{"★".repeat(full)}</Text>
      <Text style={{ color: GREY }}>{"★".repeat(5 - full)}</Text>
    </Text>
  );
}

export function RatingBadge({ rating }: { rating: RatingSummary }) {
  const { t } = useI18n();
  if (!rating.count || rating.avg === null) return <Text style={s.muted}>{t("review.none")}</Text>;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Stars value={rating.avg} size={16} />
      <Text style={{ fontWeight: "700", color: colors.text }}>{rating.avg.toFixed(1)}</Text>
      <Text style={s.muted}>· {t("review.count", { n: rating.count })}</Text>
    </View>
  );
}

export function ReviewCard({ review, title }: { review: Review; title?: string }) {
  const { lang } = useI18n();
  return (
    <View style={{ backgroundColor: colors.bg, borderRadius: 12, padding: 12, gap: 6 }}>
      {title ? <Text style={[s.muted, { fontSize: 11, fontWeight: "600" }]}>{title}</Text> : null}
      <Pressable onPress={() => router.push(`/users/${review.author.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Avatar name={review.author.name} url={review.author.avatarUrl} size={32} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "600", color: colors.text }}>{review.author.name}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Stars value={review.rating} />
            <Text style={[s.muted, { fontSize: 12 }]}>{formatDate(review.updatedAt, lang)}</Text>
          </View>
        </View>
      </Pressable>
      {review.text ? <Text style={{ color: colors.body }}>{review.text}</Text> : null}
      <ReportButton target={{ reviewId: review.id }} ownerId={review.author.id} small />
    </View>
  );
}

/** Якунланган алмашувда: шерикни баҳолаш ва шерик қўйган баҳо. */
export function TradeReview({ offer, meId, onSaved }: { offer: Offer; meId: string; onSaved: (r: Review) => void }) {
  const { t } = useI18n();
  const mine = offer.myReview ?? null;
  const other = offer.fromUser.id === meId ? offer.toUser : offer.fromUser;
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [text, setText] = useState(mine?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit() {
    if (!rating) return setMsg({ ok: false, text: t("review.pickStars") });
    setBusy(true);
    setMsg(null);
    try {
      onSaved(await api.review(offer.id, rating, text.trim() || null));
      setMsg({ ok: true, text: t("review.saved") });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : t("common.error") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[s.card, { padding: 14, gap: 10 }]}>
      <Text style={s.h2}>{mine ? t("review.yours") : t("review.title")}</Text>
      {!mine && <Text style={s.muted}>{t("review.hint")}</Text>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable
            key={i}
            onPress={() => setRating(i)}
            hitSlop={6}
            accessibilityRole="radio"
            accessibilityState={{ checked: rating === i }}
            accessibilityLabel={`${i} — ${t(`review.r${i}` as TKey)}`}
          >
            <Text style={{ fontSize: 34, color: i <= rating ? GOLD : GREY }}>★</Text>
          </Pressable>
        ))}
        <Text style={{ marginLeft: 6, fontWeight: "600", color: colors.text }}>{rating ? t(`review.r${rating}` as TKey) : ""}</Text>
      </View>
      <TextInput
        style={[s.input, { minHeight: 80, textAlignVertical: "top" }]}
        multiline
        maxLength={MAX_REVIEW_TEXT}
        value={text}
        onChangeText={setText}
        placeholder={t("review.placeholder")}
        placeholderTextColor={colors.muted}
      />
      <Button title={mine ? t("review.update") : t("review.submit")} onPress={submit} loading={busy} />
      {msg && <Text style={{ color: msg.ok ? colors.green : colors.red }}>{msg.text}</Text>}
      {offer.partnerReview && <ReviewCard review={offer.partnerReview} title={t("review.partner", { name: other.name })} />}
    </View>
  );
}
