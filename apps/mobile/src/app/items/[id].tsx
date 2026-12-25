import { categoryLabel, formatPrice, isFreeOnlyCategory, isPricedKind, itemText, kindLabel, placeLabel, priceNote, sourceLangKey, timeAgo, type Item, type TKey } from "@obmen/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Dimensions, FlatList, Image, Linking, Modal, ScrollView, Share, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { Display } from "../../components/Display";
import { KindTag } from "../../components/KindTag";
import { Pressable } from "../../components/Pressable";
import { Chevron, EyeIcon, PlusIcon } from "../../components/Icons";
import { Sky, SwapIcon } from "../../components/Sky";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ItemCard } from "../../components/ItemCard";
import { KeyboardSafe } from "../../components/KeyboardSafe";
import { PhotoViewer } from "../../components/PhotoViewer";
import { ReportButton } from "../../components/ReportButton";
import { Avatar, Button, DealOverlay, ErrorView, Field, ItemBadge, ItemPhoto, Loading, NotFoundView, OfferBadge, s } from "../../components/ui";
import { api, WEB_URL, type ItemDetail } from "../../lib/api";
import { HeartButton } from "../../lib/favorites";
import { useAuth } from "../../lib/auth";
import { tap } from "../../lib/haptics";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { plain } from "../../lib/plain";
import { colors } from "../../lib/theme";

const W = Dimensions.get("window").width;

/** Эгасига: буюм алмашувга қўйилган (яшил ✓). */
function ListedMark({ label }: { label: string }) {
  return (
    <View accessible accessibilityLabel={label} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center", marginTop: 2 }}>
      <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", lineHeight: 22 }}>✓</Text>
    </View>
  );
}

function Photos({ item }: { item: Item }) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  /** Бутун экранда очилган расм рақами (null — ёпиқ). */
  const [viewing, setViewing] = useState<number | null>(null);
  if (!item.photos.length) return <ItemPhoto item={item} style={{ width: W, height: W * 0.75 }} />;
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / W);
          if (next !== page) tap();
          setPage(next);
        }}>
        {item.photos.map((p, i) => (
          <Pressable key={p} onPress={() => setViewing(i)} accessibilityRole="imagebutton" accessibilityLabel={t("photo.open")}>
            <Image source={{ uri: p }} style={{ width: W, height: W * 0.85, backgroundColor: colors.pad }} resizeMode="contain" />
          </Pressable>
        ))}
      </ScrollView>
      {viewing !== null && <PhotoViewer photos={item.photos} index={viewing} onClose={() => setViewing(null)} />}
      {item.photos.length > 1 && (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 8 }}>
          {item.photos.map((p, i) => (
            <View key={p} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === page ? colors.brand : colors.borderDeep }} />
          ))}
        </View>
      )}
    </View>
  );
}

type CashMode = "even" | "iPay" | "theyPay";

function OfferForm({ target }: { target: ItemDetail }) {
  const { t } = useI18n();
  const mine = useFocusLoad(() => api.myItems());
  const [open, setOpen] = useState(false);
  // Уй ҳайвонлари алмашувга таклиф қилинмайди: улар фақат текинга ҳадя қилинади.
  const available = (mine.data ?? []).filter((i) => (i.status === "ACTIVE" || i.status === "HIDDEN") && !isFreeOnlyCategory(i.category));

  if (mine.loading) return <Loading />;
  if (!available.length) {
    return (
      <View style={{ alignItems: "center" }}>
        <SwapPads item={target} onPress={() => router.push("/new")} />
        <Text style={[s.muted, { textAlign: "center", marginBottom: 10 }]}>{t("offerForm.needItem")}</Text>
        <Button title={`＋ ${t("nav.addItem")}`} onPress={() => router.push("/new")} />
      </View>
    );
  }
  return (
    <View>
      <SwapPads item={target} onPress={() => setOpen(true)} />
      {/* Буюм танлаш ва алмашув шарти бутун экранли ойнада: буюмлар кўп бўлса ҳам топиш осон. */}
      <Text style={{ color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: "700", marginBottom: 12 }}>{t("offerForm.startHint")}</Text>
      <Button title={t("offerForm.send")} onPress={() => setOpen(true)} />
      {open && <OfferWizard target={target} items={available} onClose={() => setOpen(false)} />}
    </View>
  );
}

/**
 * Бутун экранли икки қадам: 1) ўз буюмини катта расмлардан танлаш; 2) алмашув шарти
 * (ўзини ўзига / мен пул қўшаман / у менга қўшсин + миқдор) ва хабар, кейин юбориш.
 */
function OfferWizard({ target, items, onClose }: { target: ItemDetail; items: Item[]; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<"pick" | "terms">("pick");
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<CashMode>("even");
  const [cash, setCash] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const chosen = items.find((i) => i.id === selected) ?? null;
  const amount = Number(cash.replace(/\D/g, "")) || 0;
  const needAmount = mode !== "even" && amount <= 0;

  async function submit() {
    if (!selected || needAmount) return;
    setSending(true);
    try {
      const cashTopUp = mode === "iPay" ? amount : mode === "theyPay" ? -amount : 0;
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: selected, cashTopUp, message: message.trim() || null });
      onClose();
      router.replace(`/offers/${offer.id}`);
    } catch (e) {
      Alert.alert(t("offerForm.sendFailed"), e instanceof Error ? e.message : "");
      setSending(false);
    }
  }
  // Телефоннинг «орқага» тугмаси: шартлардан — буюм танлашга, у ердан — ёпиш.
  const back = () => (step === "terms" ? setStep("pick") : onClose());

  const option = (m: CashMode, title: string, hint?: string) => {
    const on = mode === m;
    return (
      <Pressable
        key={m}
        onPress={() => setMode(m)}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        style={{ borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brandSoft : "#fff", padding: 14, gap: 10 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.brand : colors.faint, alignItems: "center", justifyContent: "center" }}>
            {on && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.brand }} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", fontSize: 15, color: colors.text }}>{title}</Text>
            {hint ? <Text style={[s.muted, { fontSize: 12 }]}>{hint}</Text> : null}
          </View>
        </View>
        {on && m !== "even" && (
          <TextInput
            value={cash}
            onChangeText={(v) => setCash(v.replace(/[^\d ]/g, ""))}
            keyboardType="number-pad"
            placeholder={t("offerForm.amount")}
            placeholderTextColor={colors.faint}
            autoFocus
            style={[s.input, { backgroundColor: "#fff" }]}
          />
        )}
      </Pressable>
    );
  };

  return (
    <Modal visible animationType="slide" onRequestClose={back} statusBarTranslucent>
      <KeyboardSafe>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: "#fff" }}>
            <Text style={[s.h2, { flex: 1 }]}>{step === "pick" ? t("offerForm.chooseItem") : t("offerForm.terms")}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("common.close")}>
              <Text style={{ fontSize: 22, color: colors.text }}>✕</Text>
            </Pressable>
          </View>
          {step === "pick" ? (
            <FlatList
              data={items}
              keyExtractor={(i) => i.id}
              numColumns={2}
              columnWrapperStyle={{ gap: 10 }}
              contentContainerStyle={{ padding: 12, gap: 10 }}
              renderItem={({ item }) => {
                const on = item.id === selected;
                return (
                  <Pressable
                    onPress={() => setSelected(item.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[s.card, { flex: 1, maxWidth: "50%", overflow: "hidden", borderWidth: on ? 3 : 1, borderColor: on ? colors.brand : colors.border }]}
                  >
                    <ItemPhoto item={item} style={{ width: "100%", aspectRatio: 1 }} />
                    {on && (
                      <View style={{ position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ color: "#fff", fontWeight: "900", fontSize: 17 }}>✓</Text>
                      </View>
                    )}
                    <View style={{ padding: 8 }}>
                      <Text numberOfLines={2} style={{ fontWeight: "600", color: colors.text }}>{item.title}</Text>
                      {item.status === "HIDDEN" && <Text style={[s.muted, { fontSize: 12 }]}>{t("offerForm.hidden")}</Text>}
                    </View>
                  </Pressable>
                );
              }}
            />
          ) : (
            <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }} keyboardShouldPersistTaps="handled">
              {chosen && (
                <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 10, gap: 8 }]}>
                  <ItemPhoto item={chosen} small style={{ width: 54, height: 54, borderRadius: 10 }} />
                  <Text numberOfLines={2} style={{ flex: 1, fontWeight: "600", color: colors.text }}>{chosen.title}</Text>
                  <SwapIcon size={24} color={colors.brand} />
                  <Text numberOfLines={2} style={{ flex: 1, fontWeight: "600", color: colors.text, textAlign: "right" }}>{itemText(target).title}</Text>
                  <ItemPhoto item={target} small style={{ width: 54, height: 54, borderRadius: 10 }} />
                </View>
              )}
              <Pressable onPress={() => setStep("pick")} hitSlop={8} style={{ alignSelf: "flex-start" }}>
                <Text style={{ color: colors.brand, fontWeight: "600" }}>{t("offerForm.otherItem")}</Text>
              </Pressable>
              {option("even", t("offerForm.even"), t("offerForm.evenHint"))}
              {option("iPay", t("offerForm.iPay"))}
              {option("theyPay", t("offerForm.theyPay"))}
              <Field label={t("offerForm.message")} value={message} onChangeText={setMessage} multiline maxLength={1000} placeholder={t("offerForm.messagePlaceholder")} />
            </ScrollView>
          )}
          <View style={{ padding: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderColor: colors.border, backgroundColor: "#fff" }}>
            {step === "pick" ? (
              <Button title={selected ? t("offerForm.next") : t("offerForm.pickHint")} onPress={() => setStep("terms")} disabled={!selected} />
            ) : (
              <Button title={needAmount ? t("offerForm.needAmount") : t("offerForm.send")} onPress={submit} loading={sending} disabled={needAmount} />
            )}
          </View>
        </View>
      </KeyboardSafe>
    </Modal>
  );
}

/** Текин буюмни сўраш: эвазига буюм танланмайди, фақат ихтиёрий хабар. */
function FreeRequestForm({ target }: { target: ItemDetail }) {
  const { t } = useI18n();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  async function submit() {
    setSending(true);
    try {
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: null, cashTopUp: 0, message: message.trim() || null });
      router.replace(`/offers/${offer.id}`);
    } catch (e) {
      Alert.alert(t("offerForm.sendFailed"), e instanceof Error ? e.message : "");
      setSending(false);
    }
  }
  return (
    <View>
      <Text style={[s.muted, { marginBottom: 12, lineHeight: 20 }]}>{t("free.note")}</Text>
      <Field label="" value={message} onChangeText={setMessage} multiline maxLength={1000} placeholder={t("free.messagePlaceholder")} />
      <Button title={t("free.want")} onPress={submit} loading={sending} style={{ backgroundColor: colors.clip, borderColor: colors.clip }} />
    </View>
  );
}

/** Сотув ва ижара: харидор эгасига ёзади. Аввал ёзган бўлса, ўша суҳбат очилади. Пул сайт орқали ўтмайди. */
function ContactSellerForm({ target }: { target: ItemDetail }) {
  const { t } = useI18n();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  async function submit() {
    setSending(true);
    try {
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: null, cashTopUp: 0, message: message.trim() || null });
      router.replace(`/offers/${offer.id}`);
    } catch (e) {
      Alert.alert(t("offerForm.sendFailed"), e instanceof Error ? e.message : "");
      setSending(false);
    }
  }
  return (
    <View>
      <Field label="" value={message} onChangeText={setMessage} multiline maxLength={1000} placeholder={t("sale.messagePlaceholder")} />
      <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, borderRadius: 12, padding: 10, marginBottom: 12, lineHeight: 19 }}>{t("sale.note")}</Text>
      <Button title={t(target.kind === "rent" ? "rent.contact" : "sale.contact")} onPress={submit} loading={sending} />
    </View>
  );
}

/** Сотувчининг телефони (фақат у рухсат берган бўлса): аввал яширин, босилгач кўринади ва қўнғироқ қилса бўлади. */
function PhoneReveal({ phone }: { phone: string }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return shown ? (
    <Button title={`${t("item.call")}: ${phone}`} variant="ghost" onPress={() => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, "")}`)} />
  ) : (
    <Button title={t("item.showPhone")} variant="ghost" onPress={() => setShown(true)} />
  );
}

/** Нарх (ёки эълон тури) ва ҳолат: расм остидаги ёрлиқ. */
function PriceBlock({ item }: { item: Item }) {
  const { t, lang } = useI18n();
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = priceNote(item, lang);
  const kind = item.free ? "free" : item.kind || "swap";
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {/* Ёрлиқ расмнинг пастки четига илиниб туради: нарх ёки эълон тури. */}
      <KindTag kind={kind} label={price ?? plain(kindLabel(kind, lang))} size={24} />
      {price && <Text style={{ fontWeight: "700", color: colors.body }}>{plain(kindLabel(kind, lang))}{note ? `, ${note}` : ""}</Text>}
      {item.condition && (
        <Text style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, color: colors.body, overflow: "hidden" }}>
          {t("item.condition")}: {t(`cond.${item.condition}` as TKey)}
        </Text>
      )}
    </View>
  );
}

function OwnerPanel({ item, reload }: { item: ItemDetail; reload: () => void }) {
  const { t, lang } = useI18n();
  const offers = useFocusLoad(() => api.offers("incoming", item.id), [item.id]);
  const open = (offers.data ?? []).filter((o) => o.status === "PENDING" || o.status === "ACCEPTED");

  async function setStatus(status: "ACTIVE" | "HIDDEN") {
    try {
      await api.updateItem(item.id, { status });
      reload();
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
    }
  }
  function remove() {
    Alert.alert(t("owner.deleteConfirm"), "", [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("form.remove"),
        style: "destructive",
        onPress: async () => {
          try {
            await api.deleteItem(item.id);
            router.back();
          } catch (e) {
            Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
          }
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={s.muted}>{t("owner.status")}</Text>
        <ItemBadge status={item.status} />
      </View>
      {item.status === "HIDDEN" && (
        <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 10, borderRadius: 16 }}>{t("owner.hiddenNote")}</Text>
      )}
      {item.status === "PENDING" && (
        <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 10, borderRadius: 16 }}>{t("owner.pendingNote")}</Text>
      )}
      {item.status === "HIDDEN" && <Button title={t("owner.relist")} onPress={() => setStatus("ACTIVE")} />}
      {!item.free && !isPricedKind(item.kind) && (item.status === "ACTIVE" || item.status === "HIDDEN") && <Button title={plain(t("owner.swap"))} onPress={() => router.push(`/items/swap/${item.id}`)} />}
      {item.status !== "RESERVED" && <Button title={t("owner.edit")} variant="ghost" onPress={() => router.push(`/items/edit/${item.id}`)} />}
      {item.status === "ACTIVE" && <Button title={t("owner.hide")} variant="ghost" onPress={() => setStatus("HIDDEN")} />}
      {item.status !== "RESERVED" && <Button title={t("owner.delete")} variant="danger" onPress={remove} />}

      <Text style={[s.h2, { marginTop: 10 }]}>{t(item.free ? "free.requests" : isPricedKind(item.kind) ? (item.kind === "rent" ? "rent.request" : "sale.request") : "owner.incoming")}</Text>
      {open.length ? (
        open.map((o) => (
          <Pressable key={o.id} onPress={() => router.push(`/offers/${o.id}`)} style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, padding: 8 }]}>
            {o.offeredItem ? (
              <ItemPhoto item={o.offeredItem} small style={{ width: 44, height: 44, borderRadius: 8 }} />
            ) : (
              <Avatar name={o.fromUser.name} url={o.fromUser.avatarUrl} size={44} />
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontWeight: "600", color: colors.text }}>{o.offeredItem ? itemText(o.offeredItem, item.owner.id).title : o.fromUser.name}</Text>
              <Text numberOfLines={1} style={s.muted}>{o.offeredItem ? o.fromUser.name : t(isPricedKind(item.kind) ? (item.kind === "rent" ? "rent.request" : "sale.request") : "free.request")} · {timeAgo(o.createdAt, lang)}</Text>
            </View>
            <OfferBadge status={o.status} closeReason={o.closeReason} />
          </Pressable>
        ))
      ) : (
        <Text style={s.muted}>{t("owner.noOffers")}</Text>
      )}
    </View>
  );
}

export default function ItemScreen() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { data: item, error, notFound, loading, reload, setData } = useFocusLoad(() => api.item(id), [id, user?.id]);
  // Эълон энди қўйилган бўлса, таржимаси фонда бир неча сонияда тайёр бўлади: саҳифани қайта очмасдан
  // кўрсатиш учун бир неча марта жимгина қайта сўраймиз.
  const trTries = useRef(0);
  useEffect(() => {
    if (!item || item.tr || user?.id === item.owner.id || trTries.current >= 4) return;
    if (Date.now() - new Date(item.createdAt).getTime() > 3 * 60_000) return;
    const timer = setTimeout(() => {
      trTries.current++;
      api
        .item(id)
        .then((fresh) => fresh.tr && setData(fresh))
        .catch(() => {});
    }, 6000);
    return () => clearTimeout(timer);
  }, [item, user?.id, id]);

  const [justCreated, setJustCreated] = useState(created === "1");
  // Автоматик таржима ўрнига асл матнни кўрсатиш.
  const [showOriginal, setShowOriginal] = useState(false);

  if (loading && !item) return <Loading />;
  if (notFound) return <NotFoundView title={t("notFound.itemTitle")} text={t("notFound.itemText")} />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!item) return null;
  const isOwner = user?.id === item.owner.id;
  const shown = itemText(item, user?.id);
  const text = showOriginal ? { title: item.title, description: item.description } : shown;
  const fromKey = sourceLangKey(item.tr?.from);

  return (
    <KeyboardSafe>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {isOwner && justCreated && (
          <View style={{ margin: 12, marginBottom: 0, backgroundColor: colors.greenSoft, borderRadius: 18, padding: 12, gap: 10 }}>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                            <Text style={{ flex: 1, color: colors.brandDark, fontWeight: "600", fontSize: 15, lineHeight: 21 }}>
                {t(item.status === "PENDING" ? "item.createdPending" : "item.createdOk")}
              </Text>
              <Pressable onPress={() => setJustCreated(false)} hitSlop={10} accessibilityLabel="✕">
                <Text style={{ color: colors.brandDark, fontSize: 18 }}>✕</Text>
              </Pressable>
            </View>
            <Button title={t("user.toMyItems")} onPress={() => router.navigate("/(tabs)/my")} />
          </View>
        )}
        <View>
          <Photos item={item} />
          {isOwner && item.status === "RESERVED" && item.deal && (
            <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: item.photos.length ? W * 0.85 : W * 0.75 }}>
              <DealOverlay deal={item.deal} />
            </View>
          )}
        </View>
        <View style={{ padding: 16, gap: 16 }}>
          <View>
            <View style={{ marginTop: -38, marginBottom: 10 }}>
              <PriceBlock item={item} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
              <Display size={25} accessibilityRole="header" style={{ flex: 1 }}>{text.title}</Display>
              {!isOwner && item.status === "ACTIVE" && <HeartButton itemId={item.id} variant="plain" />}
              {isOwner && item.status === "ACTIVE" && <ListedMark label={t("item.listedMark")} />}
            </View>
            <Text style={[s.muted, { marginTop: 6, fontSize: 14 }]}>{plain(categoryLabel(item.category, lang))}, {placeLabel(item.city, item.district, lang)}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 3 }}>
              <Text style={s.muted}>
                {timeAgo(item.createdAt, lang)}
                {item.offersCount > 0 ? `, ${t("item.offersCount", { n: item.offersCount })}` : ""}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <EyeIcon />
                <Text style={s.muted}>{item.views}</Text>
              </View>
            </View>
            {item.status === "ACTIVE" && (
              <Pressable
                onPress={() => void Share.share({ message: `${t("share.text")} ${text.title}\n${WEB_URL}/items/${item.id}` }).catch(() => {})}
                style={{ alignSelf: "flex-start", marginTop: 10, backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}
              >
                <Text style={{ color: colors.ink, fontWeight: "600" }}>{plain(t("share.button"))}</Text>
              </Pressable>
            )}
          </View>
          {text.description ? <Text style={{ fontSize: 16, lineHeight: 24, color: colors.body }}>{text.description}</Text> : null}
          {shown.translated && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, marginTop: -4 }}>
              <Text style={{ fontSize: 13, color: colors.muted }}>
                {fromKey ? t("tr.auto", { lang: t(fromKey) }) : t("tr.autoShort")}
              </Text>
              <Pressable onPress={() => setShowOriginal((v) => !v)} hitSlop={8} accessibilityRole="button">
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.brand }}>
                  {t(showOriginal ? "tr.showTranslation" : "tr.showOriginal")}
                </Text>
              </Pressable>
            </View>
          )}
          <Pressable onPress={() => router.push(`/users/${item.owner.id}`)} style={[s.card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, paddingRight: 16 }]}>
            <Avatar name={item.owner.name} url={item.owner.avatarUrl} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600", fontSize: 16, color: colors.text }}>{item.owner.name}</Text>
              <Text style={s.muted}>{t("item.profileAndChain").replace(/\s*→$/, "")}</Text>
            </View>
            <Chevron />
          </Pressable>

          {!isOwner && item.status === "ACTIVE" && item.owner.phone ? <PhoneReveal phone={item.owner.phone} /> : null}
          <View style={[s.card, { padding: 14 }]}>
            {isOwner ? (
              <OwnerPanel item={item} reload={reload} />
            ) : item.status !== "ACTIVE" ? (
              <Text style={[s.muted, { textAlign: "center" }]}>{t("item.notAvailable")}</Text>
            ) : user ? (
              <>
                {item.free && <Text style={[s.h2, { marginBottom: 12 }]}>{t("free.title")}</Text>}
                {item.free ? <FreeRequestForm target={item} /> : isPricedKind(item.kind) ? <ContactSellerForm target={item} /> : <OfferForm target={item} />}
              </>
            ) : (
              <View style={{ alignItems: "stretch", gap: 10 }}>
                {!item.free && !isPricedKind(item.kind) && <SwapPads item={item} onPress={() => router.push("/login")} />}
                <Text style={[s.muted, { textAlign: "center" }]}>{t(item.free ? "free.loginToWant" : isPricedKind(item.kind) ? "sale.loginToContact" : "item.loginToOffer")}</Text>
                <Button title={t("nav.login")} onPress={() => router.push("/login")} />
              </View>
            )}
          </View>
        </View>
        {!isOwner && (
          <View style={{ paddingHorizontal: 18, marginBottom: 14 }}>
            <ReportButton target={{ itemId: item.id }} ownerId={item.owner.id} />
          </View>
        )}
        <Similar id={item.id} />
      </ScrollView>
    </KeyboardSafe>
  );
}

/** Алмашув: чапда эълондаги буюм, ўнгда сизникига жой. Босилса, буюм танлаш ёки кириш очилади. */
function SwapPads({ item, onPress }: { item: Item; onPress: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const box = { width: 104, height: 104, borderRadius: 20 } as const;
  const name = { color: colors.ink, fontWeight: "600", fontSize: 13, lineHeight: 17, textAlign: "center" } as const;
  return (
    <Sky style={{ alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 16, marginBottom: 14 }}>
      <View style={{ flex: 1, minWidth: 0, alignItems: "center", gap: 9 }}>
        <ItemPhoto item={item} style={box} />
        <Text numberOfLines={2} style={name}>{itemText(item, user?.id).title}</Text>
      </View>
      <SwapIcon size={30} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t("item.yourItem")} style={({ pressed }) => ({ flex: 1, minWidth: 0, alignItems: "center", gap: 9, opacity: pressed ? 0.8 : 1 })}>
        <View style={[box, { backgroundColor: "rgba(255,255,255,0.72)", alignItems: "center", justifyContent: "center" }]}>
          <PlusIcon />
        </View>
        <Text numberOfLines={2} style={name}>{t("item.yourItem")}</Text>
      </Pressable>
    </Sky>
  );
}

/** Ўхшаш эълонлар — OLX'даги каби саҳифа пастида, икки устунли тўр. */
function Similar({ id }: { id: string }) {
  const { t } = useI18n();
  const { data } = useFocusLoad(() => api.similar(id), [id]);
  if (!data?.length) return null;
  const rows: Item[][] = [];
  for (let k = 0; k < data.length; k += 2) rows.push(data.slice(k, k + 2));
  return (
    <View style={{ paddingHorizontal: 16, marginTop: 8, gap: 10 }}>
      <Text style={s.h2}>{t("item.similar")}</Text>
      {rows.map((row) => (
        <View key={row[0].id} style={{ flexDirection: "row", gap: 10 }}>
          {row.map((i) => (
            <View key={i.id} style={{ flex: 1, maxWidth: "50%" }}>
              <ItemCard item={i} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
