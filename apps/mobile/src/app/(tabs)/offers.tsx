import { describeCash, groupOffers, isPricedKind, itemText, offerShelf, timeAgo, type Item, type Offer, type OfferShelf, type TKey } from "@obmen/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, BackHandler, FlatList, Vibration, RefreshControl, View } from "react-native";
import { Text } from "../../components/Text";
import { Art } from "../../components/Art";
import { Pressable } from "../../components/Pressable";
import { SwapIcon } from "../../components/Sky";
import { RequireAuth } from "../../components/RequireAuth";
import { Button, Empty, ErrorView, ItemPhoto, Loading, OfferBadge, s } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { tap } from "../../lib/haptics";
import { useFocusLoad } from "../../lib/hooks";
import { useI18n } from "../../lib/i18n";
import { plain } from "../../lib/plain";
import { KIND_COLORS, colors } from "../../lib/theme";

function Check({ on }: { on: boolean }) {
  return (
    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? colors.red : colors.muted, backgroundColor: on ? colors.red : colors.card, alignItems: "center", justifyContent: "center" }}>
      {on && <Text style={{ color: "#fff", fontWeight: "900" }}>✓</Text>}
    </View>
  );
}

type Action = "accept" | "reject" | "cancel" | "confirm";

/** Келишилган алмашувда ким тасдиқлагани: «шерикни кутяпмиз» ёки «навбат сизда». */
function confirmProgress(o: Offer, incoming: boolean, t: ReturnType<typeof useI18n>["t"]): string | null {
  if (o.status !== "ACCEPTED") return null;
  const mine = incoming ? o.toConfirmed : o.fromConfirmed;
  const theirs = incoming ? o.fromConfirmed : o.toConfirmed;
  const name = (incoming ? o.fromUser : o.toUser).name;
  if (mine && !theirs) return t("offers.waitPartner", { name });
  if (theirs && !mine) return t("offers.yourTurn", { name });
  return null;
}

function Round({ kind, label, onPress, disabled }: { kind: "yes" | "no"; label: string; onPress: () => void; disabled: boolean }) {
  const yes = kind === "yes";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: yes ? colors.brand : "#fff",
        borderWidth: yes ? 0 : 2,
        borderColor: colors.red,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: yes ? "#fff" : colors.red, fontSize: 18, fontWeight: "900" }}>{yes ? "✓" : "✕"}</Text>
    </Pressable>
  );
}

/**
 * Рўйхатнинг ўзидан тез жавоб: ✓ / ✕. Ҳар бири олдин тасдиқ сўрайди.
 * Келган таклиф: қабул / рад. Юборилган таклиф: қайтариб олиш.
 * Келишилган алмашув: «алмашув бўлди» / бекор қилиш.
 */
function QuickActions({ o, incoming, onDone }: { o: Offer; incoming: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const titleOf = useTitleOf();
  const [busy, setBusy] = useState(false);
  const myConfirmed = incoming ? o.toConfirmed : o.fromConfirmed;

  const run = async (action: Action) => {
    setBusy(true);
    try {
      await api.offerAction(o.id, action);
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
    } finally {
      setBusy(false);
      onDone();
    }
  };
  const ask = (title: string, text: string, action: Action, yes = t("common.yes"), no = t("common.no")) =>
    Alert.alert(title, text, [
      { text: no, style: "cancel" },
      { text: yes, onPress: () => void run(action) },
    ]);

  let yes: (() => void) | null = null;
  let no: (() => void) | null = null;
  let yesLabel = "";
  let noLabel = "";
  // Текин буюмга сўров: эвазига буюм йўқ.
  const free = !o.offeredItem;
  // Сотув ва ижара бўйича ёзишмада «қабул қилиш» йўқ: фақат ёпиш.
  const chat = free && isPricedKind(o.targetItem.kind);
  if (chat) {
    if (o.status === "PENDING") {
      noLabel = t("sale.close");
      no = () => ask(t("sale.closeConfirm"), "", incoming ? "reject" : "cancel");
    }
  } else if (o.status === "PENDING" && incoming) {
    yesLabel = t(free ? "free.give" : "offer.accept");
    noLabel = t("offer.reject");
    yes = () => ask(yesLabel, t(free ? "free.acceptNote" : "offer.acceptNote"), "accept");
    no = () => ask(t("offer.rejectConfirm"), "", "reject");
  } else if (o.status === "PENDING") {
    noLabel = t(free ? "free.withdraw" : "offer.withdraw");
    no = () => ask(t(free ? "free.withdrawConfirm" : "offer.withdrawConfirm"), "", "cancel");
  } else if (o.status === "ACCEPTED") {
    if (!myConfirmed && !o.offeredItem) {
      const title = titleOf(o.targetItem);
      yesLabel = t("free.done");
      yes = () => ask(t("free.doneTitle"), t(incoming ? "free.doneConfirmGave" : "free.doneConfirmGot", { title }), "confirm", t("free.doneYes"), t("offer.doneNo"));
    } else if (!myConfirmed && o.offeredItem) {
      const give = titleOf(incoming ? o.targetItem : o.offeredItem);
      const get = titleOf(incoming ? o.offeredItem : o.targetItem);
      yesLabel = t("offer.done");
      yes = () => ask(t("offer.doneTitle"), t("offer.doneConfirm", { give, get }), "confirm", t("offer.doneYes"), t("offer.doneNo"));
    }
    noLabel = t("offer.cancel");
    no = () => ask(t("offer.cancelConfirm"), "", "cancel");
  }
  if (!yes && !no) return null;
  return (
    <View style={{ gap: 8, alignItems: "center" }}>
      {yes && <Round kind="yes" label={yesLabel} onPress={yes} disabled={busy} />}
      {no && <Round kind="no" label={noLabel} onPress={no} disabled={busy} />}
    </View>
  );
}

/** Буюм номи одам танлаган тилда (ўзининг эълони асл ҳолида). */
function useTitleOf() {
  const { user } = useAuth();
  return (i: Item) => itemText(i, user?.id).title;
}

/** Буюм расми; текин сўров, сотув ва ижарада эвазига буюм йўқ — ўрнида эълон турининг белгиси. */
function Thumb({ item, kind = "free" }: { item: Item | null; kind?: string }) {
  if (item) return <ItemPhoto item={item} small style={{ width: 52, height: 52, borderRadius: 14 }} />;
  return (
    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: KIND_COLORS[kind]?.soft, alignItems: "center", justifyContent: "center" }}>
      <Art id={kind} size={42} />
    </View>
  );
}

function Row({
  o,
  incoming,
  select,
  onChanged,
  onLongPress,
}: {
  o: Offer;
  incoming: boolean;
  select?: { checked: boolean; toggle: () => void };
  onChanged: () => void;
  /** Архивда: босиб туриш белгилаш режимини очади (бўш катакчалар; белги фақат катакча босилганда). */
  onLongPress?: () => void;
}) {
  const { t, lang } = useI18n();
  const titleOf = useTitleOf();
  const mine = incoming ? o.targetItem : o.offeredItem;
  const theirs = incoming ? o.offeredItem : o.targetItem;
  const other = incoming ? o.fromUser : o.toUser;
  const cash = describeCash(o.cashTopUp, o.fromUser.name, o.toUser.name, lang);
  const progress = confirmProgress(o, incoming, t);
  return (
    <View style={[s.card, { flexDirection: "row", alignItems: "center", padding: 10, gap: 10 }, select?.checked && { borderColor: colors.redLine, borderWidth: 2 }]}>
      {/* Белги фақат катакчанинг ўзи босилганда қўйилади/олинади. */}
      {select && (
        <Pressable onPress={select.toggle} hitSlop={12} accessibilityRole="checkbox" accessibilityState={{ checked: select.checked }}>
          <Check on={select.checked} />
        </Pressable>
      )}
      <Pressable
        // Белгилаш режимида қатор босилса ҳеч нарса бўлмайди (таклиф очилмайди).
        onPress={select ? undefined : () => router.push(`/offers/${o.id}`)}
        // Бармоқ қўйиб юборилганда «босиш» ишламаслиги учун узоқ босиш доим ушланади.
        onLongPress={
          onLongPress
            ? () => {
                tap();
                onLongPress();
              }
            : select
              ? () => {}
              : undefined
        }
        delayLongPress={700}
        accessibilityRole="button"
        style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Thumb item={mine} kind={o.targetItem.kind} />
          <View style={{ marginHorizontal: 3 }}>
            <SwapIcon size={16} color={colors.muted} />
          </View>
          <Thumb item={theirs} kind={o.targetItem.kind} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontWeight: "600", color: colors.text }}>
            {mine && theirs
              ? `${titleOf(mine)} ⇄ ${titleOf(theirs)}`
              : `${titleOf(o.targetItem)} · ${t(isPricedKind(o.targetItem.kind) ? (o.targetItem.kind === "rent" ? "rent.request" : "sale.request") : "free.request")}`}
          </Text>
          <Text numberOfLines={1} style={s.muted}>{incoming ? t("offers.from") : t("offers.to")}: {other.name} · {timeAgo(o.updatedAt, lang)}</Text>
          {cash && <Text numberOfLines={1} style={[s.muted, { fontSize: 12 }]}>{cash}</Text>}
          <View style={{ marginTop: 4 }}>
            <OfferBadge status={o.status} closeReason={o.closeReason} />
          </View>
          {progress && <Text style={{ marginTop: 4, fontSize: 12, fontWeight: "600", color: colors.brand }}>{progress}</Text>}
        </View>
      </Pressable>
      {/* Тугмалар қатор ичида эмас, ёнида: тугма ичида тугма бўлмасин. */}
      {!select && <QuickActions o={o} incoming={incoming} onDone={onChanged} />}
    </View>
  );
}

type Entry = { kind: "head"; key: TKey; n: number } | { kind: "offer"; offer: Offer };

function Offers() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const [shelf, setShelf] = useState<OfferShelf>("active");
  // Архивни тозалаш: белгилаш режими ва белгиланган таклифлар.
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // Иккала қути битта сўров билан: тепадаги тугмаларда фаол таклифлар сони кўринади.
  const { data, error, loading, refreshing, reload } = useFocusLoad(() => api.offers("all"), [user?.id]);

  const inBox = (b: "incoming" | "outgoing") => (data ?? []).filter((o) => (b === "incoming" ? o.toUser.id : o.fromUser.id) === user?.id);
  const list = inBox(box);
  const count = (b: "incoming" | "outgoing", sh: OfferShelf) => inBox(b).filter((o) => offerShelf(o) === sh).length;
  const entries: Entry[] = groupOffers(list, shelf).flatMap((g) => [
    { kind: "head" as const, key: g.key, n: g.offers.length },
    ...g.offers.map((offer) => ({ kind: "offer" as const, offer })),
  ]);

  const archived = shelf === "archive" ? entries.flatMap((e) => (e.kind === "offer" ? [e.offer.id] : [])) : [];
  const allPicked = archived.length > 0 && picked.length === archived.length;
  const stopSelecting = () => {
    setSelecting(false);
    setPicked([]);
  };
  // Белгилаш очиқ бўлса, телефондаги «орқага» тугмаси аввал белгилашни ёпади (бошқа бўлимга ўтмайди).
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setSelecting(false);
        setPicked([]);
        return true;
      });
      return () => sub.remove();
    }, [selecting]),
  );
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const removePicked = () =>
    Alert.alert(t("offers.deleteSelected", { n: picked.length }), t("offers.deleteSelectedConfirm", { n: picked.length }), [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("offers.deleteSelected", { n: picked.length }),
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await api.hideOffers(picked);
            stopSelecting();
            reload();
          } catch (e) {
            Alert.alert(e instanceof Error ? e.message : t("common.error"));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", margin: 12, marginBottom: 8, backgroundColor: colors.pad, borderRadius: 12, padding: 4 }}>
        {(["incoming", "outgoing"] as const).map((b) => {
          const n = count(b, "active");
          return (
            <Pressable key={b} onPress={() => { setBox(b); stopSelecting(); }} style={{ flex: 1, flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 9, borderRadius: 9, backgroundColor: box === b ? "#fff" : "transparent", alignItems: "center" }}>
              <Text style={{ fontWeight: "600", color: box === b ? colors.text : colors.muted }}>{plain(t(b === "incoming" ? "offers.incoming" : "offers.outgoing"))}</Text>
              {n > 0 && (
                <View style={{ backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{n}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {list.length > 0 && (
        <View style={{ flexDirection: "row", marginHorizontal: 12, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          {(["active", "archive"] as const).map((sh) => (
            <Pressable key={sh} onPress={() => { setShelf(sh); stopSelecting(); }} style={{ flex: 1, alignItems: "center", paddingVertical: 10, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: shelf === sh ? colors.brand : "transparent" }}>
              <Text style={{ fontWeight: "700", color: shelf === sh ? colors.text : colors.muted }}>
                {plain(t(sh === "active" ? "offers.active" : "offers.archive"))} ({count(box, sh)})
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {archived.length > 0 &&
        (!selecting ? (
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 12, marginBottom: 8 }}>
            <Button title={t("offers.select")} variant="ghost" onPress={() => setSelecting(true)} />
          </View>
        ) : (
          <View style={[s.card, { marginHorizontal: 12, marginBottom: 10, padding: 10, gap: 10 }]}>
            <Pressable onPress={() => setPicked(allPicked ? [] : archived)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Check on={allPicked} />
              <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{allPicked ? t("offers.unselectAll") : t("offers.selectAll")}</Text>
              <Text style={s.muted}>{t("offers.selected", { n: picked.length })}</Text>
            </Pressable>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button title={t("offers.deleteSelected", { n: picked.length })} variant="danger" onPress={removePicked} disabled={!picked.length} loading={busy} style={{ flex: 1 }} />
              <Button title={t("offers.selectCancel")} variant="ghost" onPress={stopSelecting} style={{ flex: 1 }} />
            </View>
          </View>
        ))}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(e) => (e.kind === "head" ? e.key : e.offer.id)}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24, gap: 10 }}
          renderItem={({ item: e }) =>
            e.kind === "head" ? (
              <Text style={[s.muted, { fontWeight: "700", marginTop: 4 }]}>{plain(t(e.key))} ({e.n})</Text>
            ) : (
              <Row o={e.offer} incoming={box === "incoming"} select={selecting ? { checked: picked.includes(e.offer.id), toggle: () => toggle(e.offer.id) } : undefined}
                onChanged={reload}
                onLongPress={
                  shelf === "archive" && !selecting
                    ? () => {
                        // Қисқа титраш: белгилаш очилгани қўлга сезилсин.
                        Vibration.vibrate(50);
                        setSelecting(true);
                        setPicked([]);
                      }
                    : undefined
                }
              />
            )
          }
          ListEmptyComponent={
            list.length ? (
              <Text style={[s.muted, { textAlign: "center", paddingVertical: 40 }]}>{shelf === "active" ? t("offers.emptyActive") : t("offers.emptyArchive")}</Text>
            ) : (
              <Empty
                title={box === "incoming" ? t("offers.emptyIn") : t("offers.emptyOut")}
                text={box === "incoming" ? t("offers.emptyInText") : t("offers.emptyOutText")}
              />
            )
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand} />}
        />
      )}
    </View>
  );
}

export default function OffersScreen() {
  return (
    <RequireAuth>
      <Offers />
    </RequireAuth>
  );
}
