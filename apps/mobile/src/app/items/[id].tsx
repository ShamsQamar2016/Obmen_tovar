import { categoryLabel, timeAgo, type Item } from "@obmen/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Dimensions, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar, Button, ErrorView, Field, ItemBadge, ItemPhoto, Loading, OfferBadge, s } from "../../components/ui";
import { api, type ItemDetail } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useFocusLoad } from "../../lib/hooks";
import { colors } from "../../lib/theme";

const W = Dimensions.get("window").width;

function Photos({ item }: { item: Item }) {
  const [page, setPage] = useState(0);
  if (!item.photos.length) return <ItemPhoto item={item} style={{ width: W, height: W * 0.75 }} />;
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}>
        {item.photos.map((p) => (
          <Image key={p} source={{ uri: p }} style={{ width: W, height: W * 0.85, backgroundColor: "#eee" }} resizeMode="contain" />
        ))}
      </ScrollView>
      {item.photos.length > 1 && (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 8 }}>
          {item.photos.map((p, i) => (
            <View key={p} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === page ? colors.brand : "#d6d3d1" }} />
          ))}
        </View>
      )}
    </View>
  );
}

function OfferForm({ target }: { target: ItemDetail }) {
  const mine = useFocusLoad(() => api.myItems());
  const [selected, setSelected] = useState<string | null>(null);
  const [cash, setCash] = useState("");
  const [meAdds, setMeAdds] = useState(true);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const available = (mine.data ?? []).filter((i) => i.status === "ACTIVE" || i.status === "HIDDEN");

  async function submit() {
    if (!selected) return;
    setSending(true);
    try {
      const amount = Number(cash.replace(/\D/g, "")) || 0;
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: selected, cashTopUp: meAdds ? amount : -amount, message: message.trim() || null });
      router.replace(`/offers/${offer.id}`);
    } catch (e) {
      Alert.alert("Юборилмади", e instanceof Error ? e.message : "");
      setSending(false);
    }
  }

  if (mine.loading) return <Loading />;
  if (!available.length) {
    return (
      <View style={{ alignItems: "center" }}>
        <Text style={[s.muted, { textAlign: "center", marginBottom: 10 }]}>Таклиф бериш учун аввал ўз буюмингизни жойланг.</Text>
        <Button title="＋ Буюм қўшиш" onPress={() => router.push("/new")} />
      </View>
    );
  }
  return (
    <View>
      <Text style={s.label}>Қайси буюмингизни таклиф қиласиз?</Text>
      <View style={{ gap: 8, marginBottom: 14 }}>
        {available.map((i) => (
          <Pressable key={i.id} onPress={() => setSelected(i.id)} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, borderWidth: selected === i.id ? 2 : 1, borderColor: selected === i.id ? colors.brand : colors.border, backgroundColor: selected === i.id ? colors.brandSoft : "#fff" }}>
            <ItemPhoto item={i} style={{ width: 44, height: 44, borderRadius: 8 }} />
            <Text numberOfLines={1} style={{ flex: 1, fontWeight: "500", color: colors.text }}>{i.title}</Text>
            {i.status === "HIDDEN" && <Text style={s.muted}>яширин</Text>}
          </Pressable>
        ))}
      </View>
      <Text style={s.label}>Устига пул (ихтиёрий)</Text>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
        {[true, false].map((v) => (
          <Pressable key={String(v)} onPress={() => setMeAdds(v)} style={[s.chip, meAdds === v && s.chipActive]}>
            <Text style={{ color: meAdds === v ? "#fff" : colors.text }}>{v ? "Мен қўшаман" : "Сиз қўшасиз"}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Миқдор (сўм)" value={cash} onChangeText={(t) => setCash(t.replace(/[^\d ]/g, ""))} keyboardType="number-pad" placeholder="0" />
      <Field label="Хабар" value={message} onChangeText={setMessage} multiline maxLength={1000} placeholder="Салом! Алмашишга тайёрман..." />
      <Button title="🔄 Таклиф юбориш" onPress={submit} loading={sending} disabled={!selected} />
    </View>
  );
}

function OwnerPanel({ item, reload }: { item: ItemDetail; reload: () => void }) {
  const offers = useFocusLoad(() => api.offers("incoming", item.id), [item.id]);
  const open = (offers.data ?? []).filter((o) => o.status === "PENDING" || o.status === "ACCEPTED");

  async function setStatus(status: "ACTIVE" | "HIDDEN") {
    try {
      await api.updateItem(item.id, { status });
      reload();
    } catch (e) {
      Alert.alert("Хатолик", e instanceof Error ? e.message : "");
    }
  }
  function remove() {
    Alert.alert("Ўчирасизми?", "Унга келган таклифлар ёпилади.", [
      { text: "Йўқ", style: "cancel" },
      {
        text: "Ўчириш",
        style: "destructive",
        onPress: async () => {
          try {
            await api.deleteItem(item.id);
            router.back();
          } catch (e) {
            Alert.alert("Хатолик", e instanceof Error ? e.message : "");
          }
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={s.muted}>Ҳолати:</Text>
        <ItemBadge status={item.status} />
      </View>
      {item.status === "HIDDEN" && (
        <Text style={{ backgroundColor: colors.amberSoft, color: colors.amber, padding: 10, borderRadius: 10 }}>
          Бу буюм бошқаларга кўринмайди. Алмашувда олган бўлсангиз — алмашувга қўйиб, занжирни давом эттиринг!
        </Text>
      )}
      {item.status === "HIDDEN" && <Button title="🔄 Алмашувга қўйиш" onPress={() => setStatus("ACTIVE")} />}
      {item.status !== "RESERVED" && <Button title="✏️ Таҳрирлаш" variant="ghost" onPress={() => router.push(`/items/edit/${item.id}`)} />}
      {item.status === "ACTIVE" && <Button title="🙈 Яшириш" variant="ghost" onPress={() => setStatus("HIDDEN")} />}
      {item.status !== "RESERVED" && <Button title="🗑 Ўчириш" variant="danger" onPress={remove} />}

      <Text style={[s.h2, { marginTop: 10 }]}>Келган таклифлар</Text>
      {open.length ? (
        open.map((o) => (
          <Pressable key={o.id} onPress={() => router.push(`/offers/${o.id}`)} style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, padding: 8 }]}>
            <ItemPhoto item={o.offeredItem} style={{ width: 44, height: 44, borderRadius: 8 }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontWeight: "600", color: colors.text }}>{o.offeredItem.title}</Text>
              <Text style={s.muted}>{o.fromUser.name} · {timeAgo(o.createdAt)}</Text>
            </View>
            <OfferBadge status={o.status} />
          </Pressable>
        ))
      ) : (
        <Text style={s.muted}>Ҳозирча таклиф йўқ.</Text>
      )}
    </View>
  );
}

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: item, error, loading, reload } = useFocusLoad(() => api.item(id), [id, user?.id]);

  if (loading && !item) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!item) return null;
  const isOwner = user?.id === item.owner.id;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <Photos item={item} />
        <View style={{ padding: 16, gap: 14 }}>
          <View>
            <Text style={s.muted}>{categoryLabel(item.category)} · 📍 {item.city}</Text>
            <Text style={[s.h1, { marginTop: 4 }]}>{item.title}</Text>
            <Text style={[s.muted, { marginTop: 2 }]}>
              {timeAgo(item.createdAt)} · 👁 {item.views}
              {item.offersCount > 0 ? ` · ${item.offersCount} та таклиф` : ""}
            </Text>
          </View>
          {item.wants ? (
            <View style={{ backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: colors.brand, fontSize: 12, fontWeight: "700" }}>НИМАГА АЛМАШАДИ</Text>
              <Text style={{ fontWeight: "600", marginTop: 2, color: colors.text }}>{item.wants}</Text>
            </View>
          ) : null}
          {item.description ? <Text style={{ fontSize: 15, lineHeight: 22, color: "#44403c" }}>{item.description}</Text> : null}
          <Pressable onPress={() => router.push(`/users/${item.owner.id}`)} style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, padding: 10 }]}>
            <Avatar name={item.owner.name} url={item.owner.avatarUrl} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600", color: colors.text }}>{item.owner.name}</Text>
              <Text style={s.muted}>Профил ва алмашув занжири →</Text>
            </View>
          </Pressable>

          <View style={[s.card, { padding: 14 }]}>
            {isOwner ? (
              <OwnerPanel item={item} reload={reload} />
            ) : item.status !== "ACTIVE" ? (
              <Text style={[s.muted, { textAlign: "center" }]}>Бу буюм ҳозир алмашувда эмас.</Text>
            ) : user ? (
              <>
                <Text style={[s.h2, { marginBottom: 12 }]}>Алмашишни таклиф қилинг</Text>
                <OfferForm target={item} />
              </>
            ) : (
              <View style={{ alignItems: "center", gap: 10 }}>
                <Text style={s.muted}>Таклиф бериш учун тизимга киринг.</Text>
                <Button title="✈️ Telegram орқали кириш" variant="telegram" onPress={() => router.push("/login")} />
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
