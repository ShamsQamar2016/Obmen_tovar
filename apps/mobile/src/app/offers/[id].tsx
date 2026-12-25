import { HTML_LANG, closedReasonText, describeCash, formatPrice, isPricedKind, isRisky, itemText, type Message, type Offer, tashkentDay } from "@obmen/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Linking, ScrollView, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { Art } from "../../components/Art";
import { Pressable } from "../../components/Pressable";
import { Sky, SwapIcon } from "../../components/Sky";
import { KeyboardSafe } from "../../components/KeyboardSafe";
import { RequireAuth } from "../../components/RequireAuth";
import { TradeReview } from "../../components/Reviews";
import { Button, ErrorView, ItemPhoto, Loading, OfferBadge, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { plain } from "../../lib/plain";
import { colors } from "../../lib/theme";

function Side({ offer, which, caption }: { offer: Offer; which: "offered" | "target"; caption: string }) {
  const { user } = useAuth();
  const item = which === "offered" ? offer.offeredItem : offer.targetItem;
  if (!item) return <GiftSide offer={offer} />;
  return (
    <Pressable onPress={() => router.push(`/items/${item.id}`)} style={[s.card, { flex: 1, overflow: "hidden" }]}>
      <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 1 }} />
      <View style={{ padding: 8 }}>
        <Text style={[s.muted, { fontSize: 11 }]}>{caption}</Text>
        <Text numberOfLines={2} style={{ fontWeight: "600", color: colors.text }}>{itemText(item, user?.id).title}</Text>
      </View>
    </Pressable>
  );
}

/** Текин буюмга сўровда сўровчи томонида буюм йўқ: «🎁 Эвазига ҳеч нарса». */
function GiftSide({ offer }: { offer: Offer }) {
  const { t } = useI18n();
  return (
    <View style={[s.card, { flex: 1, overflow: "hidden" }]}>
      <View style={{ width: "100%", aspectRatio: 1, backgroundColor: colors.clipSoft, alignItems: "center", justifyContent: "center" }}>
        <Art id="free" size={104} />
      </View>
      <View style={{ padding: 8 }}>
        <Text style={[s.muted, { fontSize: 11 }]}>{offer.fromUser.name}</Text>
        <Text numberOfLines={2} style={{ fontWeight: "600", color: colors.text }}>{t("free.nothing")}</Text>
      </View>
    </View>
  );
}

function Chat({ offer, meId }: { offer: Offer; meId: string }) {
  const { t, lang } = useI18n();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const last = useRef<string | undefined>(undefined);
  const closed = offer.status === "REJECTED" || offer.status === "CANCELLED";

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      const fresh = await api.messages(offer.id, last.current).catch(() => []);
      if (!stop && fresh.length) {
        last.current = fresh[fresh.length - 1].createdAt;
        setMessages((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))]);
      }
    };
    void poll();
    const timer = setInterval(poll, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [offer.id]);

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    try {
      const m = await api.sendMessage(offer.id, text);
      // `last` сурилмайди: икки сўров орасида шеригимиз ёзган хабар кейинги сўровда келади.
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      setText("");
    } catch (e) {
      Alert.alert(t("offerForm.sendFailed"), e instanceof Error ? e.message : "");
    } finally {
      setSending(false);
    }
  }

  // warn: суҳбатдош олдиндан тўлов, карта, SMS код ёки бегона ҳавола ҳақида ёзди — остида огоҳлантириш.
  const bubble = (mine: boolean, body: React.ReactNode, key: string, tint?: string, warn?: boolean) => (
    <View key={key} style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
      <View style={{ maxWidth: "82%", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: tint ?? (mine ? colors.brand : colors.pad) }}>
        {body}
      </View>
      {warn && !mine ? (
        <Text
          accessibilityRole="alert"
          style={{ maxWidth: "82%", marginTop: 4, backgroundColor: colors.amberSoft, borderColor: colors.amberLine, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, lineHeight: 17, color: colors.amber }}
        >
          {t("chat.riskWarning")}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[s.card, { padding: 12, gap: 8 }]}>
      <Text style={s.h2}>{plain(t("chat.title"))}</Text>
      {offer.message
        ? bubble(
            offer.fromUser.id === meId,
            <>
              <Text style={{ fontSize: 11, color: colors.amber }}>{t("chat.intro")}</Text>
              <Text style={{ color: colors.text }}>{offer.message}</Text>
            </>,
            "intro",
            colors.amberSoft,
            isRisky(offer.message),
          )
        : null}
      {messages.map((m) =>
        bubble(
          m.senderId === meId,
          <>
            <Text style={{ color: m.senderId === meId ? "#fff" : colors.text, fontSize: 15 }}>{m.text}</Text>
            <Text style={{ fontSize: 10, textAlign: "right", color: m.senderId === meId ? "#ffffffb0" : colors.muted }}>
              {new Date(m.createdAt).toLocaleTimeString(HTML_LANG[lang], { hour: "2-digit", minute: "2-digit" })}
            </Text>
          </>,
          m.id,
          undefined,
          isRisky(m.text),
        ),
      )}
      {!messages.length && !offer.message && <Text style={[s.muted, { textAlign: "center", paddingVertical: 12 }]}>{t("chat.empty")}</Text>}
      {!closed && (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
          <TextInput value={text} onChangeText={setText} placeholder={t("chat.placeholder")} placeholderTextColor={colors.faint} style={[s.input, { flex: 1 }]} maxLength={2000} multiline />
          <Button title="➤" onPress={send} loading={sending} disabled={!text.trim()} style={{ paddingHorizontal: 18 }} />
        </View>
      )}
    </View>
  );
}

export default function OfferScreen() {
  return (
    <RequireAuth>
      <OfferView />
    </RequireAuth>
  );
}

function OfferView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { data: offer, setData, error, loading, reload } = useFocusLoad(() => api.offer(id), [id]);
  const [busy, setBusy] = useState(false);

  if (!user || (loading && !offer)) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!offer) return null;

  const isTo = offer.toUser.id === user.id;
  const isFrom = offer.fromUser.id === user.id;
  const other = isTo ? offer.fromUser : offer.toUser;
  const myConfirmed = isTo ? offer.toConfirmed : offer.fromConfirmed;
  const otherConfirmed = isTo ? offer.fromConfirmed : offer.toConfirmed;
  const cash = describeCash(offer.cashTopUp, offer.fromUser.name, offer.toUser.name, lang);
  /** Текин буюмга сўров: сўровчи эвазига ҳеч нарса бермайди. */
  const free = !offer.offeredItem;
  /** Сотув ёки ижара бўйича ёзишма: қабул/тасдиқ йўқ, фақат суҳбат. */
  const chat = free && isPricedKind(offer.targetItem.kind);
  const titleOf = (i: Offer["targetItem"]) => itemText(i, user.id).title;
  const listingPrice = chat ? formatPrice(offer.targetItem, lang) : null;

  const run = async (action: "accept" | "reject" | "cancel" | "confirm") => {
    setBusy(true);
    try {
      setData(await api.offerAction(id, action));
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
      reload();
    } finally {
      setBusy(false);
    }
  };
  const ask = (title: string, action: "accept" | "reject" | "cancel" | "confirm") =>
    Alert.alert(title, "", [
      { text: t("common.no"), style: "cancel" },
      { text: t("common.yes"), onPress: () => void run(action) },
    ]);

  // Ўзи берадиган ва оладиган буюм номлари билан аниқ савол: «Люстрани бердингизми ва Билетни олдингизми?»
  const confirmDone = () => {
    const o = offer.offeredItem;
    const question = o
      ? t("offer.doneConfirm", { give: titleOf(isFrom ? o : offer.targetItem), get: titleOf(isFrom ? offer.targetItem : o) })
      : t(isFrom ? "free.doneConfirmGot" : "free.doneConfirmGave", { title: titleOf(offer.targetItem) });
    Alert.alert(t(free ? "free.doneTitle" : "offer.doneTitle"), question, [
      { text: t("offer.doneNo"), style: "cancel" },
      { text: t(free ? "free.doneYes" : "offer.doneYes"), onPress: () => void run("confirm") },
    ]);
  };

  return (
    <KeyboardSafe>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "flex-end" }}>
          <OfferBadge status={offer.status} closeReason={offer.closeReason} />
        </View>
        {chat ? (
          <Pressable onPress={() => router.push(`/items/${offer.targetItem.id}`)} style={[s.card, { flexDirection: "row", gap: 12, padding: 10, alignItems: "center" }]}>
            <ItemPhoto item={offer.targetItem} style={{ width: 96, height: 80, borderRadius: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={[s.muted, { fontSize: 11, fontWeight: "700" }]}>{t(offer.targetItem.kind === "rent" ? "rent.chatTitle" : "sale.chatTitle")}</Text>
              <Text numberOfLines={2} style={{ fontWeight: "600", fontSize: 16, color: colors.text }}>{titleOf(offer.targetItem)}</Text>
              {listingPrice && <Text style={{ fontWeight: "800", color: colors.text, marginTop: 2 }}>{listingPrice}</Text>}
              <Text style={s.muted}>{(isTo ? offer.fromUser : offer.toUser).name}</Text>
            </View>
          </Pressable>
        ) : (
          <Sky style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 22, padding: 12 }}>
            <Side offer={offer} which="offered" caption={isFrom ? t("offer.youGive") : t("offer.theyGive", { name: offer.fromUser.name })} />
            <SwapIcon size={28} />
            <Side offer={offer} which="target" caption={isTo ? t("offer.youGive") : t("offer.theyGive", { name: offer.toUser.name })} />
          </Sky>
        )}
        {cash && <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 10, borderRadius: 16, textAlign: "center" }}>{cash}</Text>}

        <View style={[s.card, { padding: 14, gap: 10 }]}>
          {chat && offer.status === "PENDING" && (
            <>
              {isTo && <Text style={{ color: colors.text }}>{t("sale.incomingText", { name: offer.fromUser.name })}</Text>}
              <Text style={s.muted}>{t("sale.chatHint")}</Text>
              <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, borderRadius: 16, padding: 10, lineHeight: 19 }}>{t("sale.note")}</Text>
              <Button title={t("sale.close")} variant="ghost" onPress={() => ask(t("sale.closeConfirm"), isTo ? "reject" : "cancel")} disabled={busy} />
            </>
          )}
          {!chat && offer.status === "PENDING" && isTo && (
            <>
              <Text style={{ color: colors.text }}>{t(free ? "free.incomingText" : "offer.incomingText", { name: offer.fromUser.name })}</Text>
              <Text style={s.muted}>{t(free ? "free.acceptNote" : "offer.acceptNote")}</Text>
              <Button title={t(free ? "free.give" : "offer.accept")} onPress={() => run("accept")} loading={busy} />
              <Button title={t("offer.reject")} variant="ghost" onPress={() => ask(t("offer.rejectConfirm"), "reject")} disabled={busy} />
            </>
          )}
          {!chat && offer.status === "PENDING" && isFrom && (
            <>
              <Text style={{ color: colors.text }}>{t("offer.waiting", { name: offer.toUser.name })}</Text>
              <Button
                title={t(free ? "free.withdraw" : "offer.withdraw")}
                variant="ghost"
                onPress={() => ask(t(free ? "free.withdrawConfirm" : "offer.withdrawConfirm"), "cancel")}
                disabled={busy}
              />
            </>
          )}
          {offer.status === "ACCEPTED" && (
            <>
              <Text style={{ color: colors.text }}>{t("offer.agreed", { name: other.name })}</Text>
              {other.telegramUsername && (
                <Button title={t("offer.writeTelegram", { username: other.telegramUsername })} variant="telegram" onPress={() => Linking.openURL(`https://t.me/${other.telegramUsername}`)} />
              )}
              <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 10, borderRadius: 16, lineHeight: 19 }}>{t("safety.meet")}</Text>
              <Text style={s.muted}>{t("offer.you")}: {myConfirmed ? t("offer.youConfirmed") : t("offer.pending")} · {other.name}: {otherConfirmed ? t("offer.theyConfirmed") : t("offer.pending")}</Text>
              {!myConfirmed ? (
                <View style={{ backgroundColor: colors.brandSoft, borderWidth: 1, borderColor: colors.brand, borderRadius: 14, padding: 14, gap: 10 }}>
                  <Text style={s.h2}>{t(free ? "free.doneTitle" : "offer.doneTitle")}</Text>
                  <Text style={{ color: colors.text, lineHeight: 20 }}>{t(free ? "free.doneHint" : "offer.doneHint")}</Text>
                  <Button title={t(free ? "free.done" : "offer.done")} onPress={confirmDone} loading={busy} />
                </View>
              ) : (
                !otherConfirmed && <Text style={{ color: colors.text }}>{t("offer.waitOther", { name: other.name })}</Text>
              )}
              {offer.autoCompleteAt && (
                <Text style={{ backgroundColor: colors.blueSoft, color: colors.blue, padding: 10, borderRadius: 10, lineHeight: 19 }}>
                  {t("offer.autoComplete", { date: tashkentDay(offer.autoCompleteAt) })}
                </Text>
              )}
              <Button title={t("offer.cancel")} variant="danger" onPress={() => ask(t("offer.cancelConfirm"), "cancel")} disabled={busy} />
            </>
          )}
          {offer.status === "COMPLETED" && (
            <View style={{ alignItems: "center", gap: 8 }}>
              <Art id={free ? "free" : "swap"} size={120} />
              <Text style={s.h2}>{t(free ? "free.completed" : "offer.completed")}</Text>
              <Text style={[s.muted, { textAlign: "center" }]}>{t(free ? "free.completedText" : "offer.completedText")}</Text>
              {offer.offeredItem && (
                <>
                  <Button title={t("offer.tradeAgain")} onPress={() => router.push(`/items/${isFrom ? offer.targetItem.id : offer.offeredItem!.id}`)} style={{ alignSelf: "stretch" }} />
                  <Button title={t("offer.myChain")} variant="ghost" onPress={() => router.push(`/users/${user.id}`)} style={{ alignSelf: "stretch" }} />
                </>
              )}
            </View>
          )}
          {(offer.status === "REJECTED" || offer.status === "CANCELLED") && <Text style={[s.muted, { textAlign: "center" }]}>{closedReasonText(offer, lang) ?? t("offer.closed")}</Text>}
        </View>

        {offer.status === "COMPLETED" && <TradeReview offer={offer} meId={user.id} onSaved={(r) => setData({ ...offer, myReview: r })} />}

        <Chat offer={offer} meId={user.id} />
      </ScrollView>
    </KeyboardSafe>
  );
}
