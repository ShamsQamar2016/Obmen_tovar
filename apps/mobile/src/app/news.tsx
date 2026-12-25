import { THUMB, formatDate, tgTextParts, thumb, type ChannelPost, type TextPart } from "@obmen/shared";
import { useState } from "react";
import { Alert, FlatList, Image, Linking, RefreshControl, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "../components/Text";
import { Display } from "../components/Display";
import { Pressable } from "../components/Pressable";
import { Button, Empty, ErrorView, Loading } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { channelUrl, useTelegramChannel } from "../lib/channel";
import { useFocusLoad } from "../lib/hooks";
import { tap } from "../lib/haptics";
import { useI18n } from "../lib/i18n";
import { colors } from "../lib/theme";

const SKY = colors.telegram;

function Part({ p }: { p: TextPart }) {
  const style = {
    fontWeight: p.bold ? ("700" as const) : undefined,
    fontStyle: p.italic ? ("italic" as const) : undefined,
    textDecorationLine: p.underline || p.href ? ("underline" as const) : p.strike ? ("line-through" as const) : undefined,
    fontFamily: p.code ? "monospace" : undefined,
    color: p.href ? colors.brand : undefined,
  };
  return (
    <Text style={style} onPress={p.href ? () => void Linking.openURL(p.href!) : undefined}>
      {p.text}
    </Text>
  );
}

/** Пост расмлари: битта бўлса — бутун кенгликда, кўп бўлса — бармоқ билан суриб варақланади. */
function Photos({ photos, width }: { photos: string[]; width: number }) {
  const [i, setI] = useState(0);
  if (!photos.length) return null;
  return (
    <View style={{ marginBottom: 10 }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ borderRadius: 12, backgroundColor: colors.pad }}
      >
        {photos.map((src) => (
          <Image key={src} source={{ uri: thumb(src, THUMB.card) }} style={{ width, height: width }} resizeMode="contain" />
        ))}
      </ScrollView>
      {photos.length > 1 && (
        <View style={{ position: "absolute", bottom: 10, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 5 }}>
          {photos.map((src, k) => (
            <View key={src} style={{ height: 7, width: k === i ? 18 : 7, borderRadius: 4, backgroundColor: k === i ? "#fff" : "rgba(255,255,255,0.6)" }} />
          ))}
        </View>
      )}
    </View>
  );
}

function PostCard({ post, onHide }: { post: ChannelPost; onHide?: () => void }) {
  const { t, lang } = useI18n();
  const { width } = useWindowDimensions();
  const parts = tgTextParts(post.text, post.entities);
  return (
    <View style={{ backgroundColor: "#fff", borderRadius: 22, padding: 12 }}>
      <Photos photos={post.photos} width={width - 24 - 24} />
      {parts.length > 0 && (
        <Text style={{ fontSize: 15, lineHeight: 22, color: colors.text }}>
          {parts.map((p, k) => (
            <Part key={k} p={p} />
          ))}
        </Text>
      )}
      {post.media && (
        <Text style={{ marginTop: 8, backgroundColor: colors.blueSoft, color: colors.blue, padding: 10, borderRadius: 10, overflow: "hidden" }}>{t("news.mediaHint")}</Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          {formatDate(post.postedAt, lang)}
          {post.editedAt ? ` · ${t("news.edited")}` : ""}
        </Text>
        <View style={{ flexDirection: "row", gap: 14 }}>
          {onHide && (
            <Pressable onPress={onHide} hitSlop={8}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>{t("news.hide")}</Text>
            </Pressable>
          )}
          {post.url && (
            <Pressable onPress={() => void Linking.openURL(post.url!)} hitSlop={8}>
              <Text style={{ color: SKY, fontWeight: "600", fontSize: 13 }}>{t("news.openInTg")} ↗</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

export default function NewsScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const channel = useTelegramChannel();
  const first = useFocusLoad(() => api.channelPosts(), []);
  const [more, setMore] = useState<ChannelPost[]>([]);
  const [next, setNext] = useState<string | null | undefined>(undefined);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [loadingMore, setLoadingMore] = useState(false);

  if (first.loading && !first.data) return <Loading />;
  if (first.error && !first.data) return <ErrorView message={first.error} onRetry={first.reload} />;

  const cursor = next === undefined ? first.data?.next ?? null : next;
  const posts = [...(first.data?.items ?? []), ...more].filter((p) => !hidden.has(p.id));

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.channelPosts(cursor);
      setMore((m) => [...m, ...page.items]);
      setNext(page.next);
    } catch {
      // Кейинги сафар яна уринилади.
    } finally {
      setLoadingMore(false);
    }
  }

  function hide(id: string) {
    Alert.alert(t("news.hide"), t("news.hideConfirm"), [
      { text: t("common.no"), style: "cancel" },
      {
        text: t("news.hide"),
        style: "destructive",
        onPress: async () => {
          try {
            await api.hideChannelPost(id);
            setHidden((h) => new Set(h).add(id));
          } catch (e) {
            Alert.alert(t("common.error"), e instanceof Error ? e.message : "");
          }
        },
      },
    ]);
  }

  const header = (
    <View style={{ backgroundColor: colors.ink, borderRadius: 22, padding: 18, marginBottom: 2 }}>
      <Display size={25} color="#fff">{t("news.title")}</Display>
      <Text style={{ color: "#fff", opacity: 0.9, marginTop: 4 }}>{t("news.subtitle")}</Text>
      {channel && (
        <Pressable
          onPress={() => void Linking.openURL(channelUrl(channel))}
          style={{ alignSelf: "flex-start", marginTop: 12, backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11 }}
        >
          <Text style={{ color: colors.ink, fontWeight: "600" }}>{t("news.subscribe")}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 12, gap: 12 }}
      ListHeaderComponent={header}
      renderItem={({ item }) => <PostCard post={item} onHide={user?.isAdmin && !item.id.startsWith("item-") ? () => hide(item.id) : undefined} />}
      ListEmptyComponent={<Empty title={t("news.empty")} />}
      ListFooterComponent={cursor ? <Button title={loadingMore ? t("common.loading") : t("news.more")} variant="ghost" onPress={loadMore} /> : undefined}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={first.refreshing}
          onRefresh={() => {
            tap();
            setMore([]);
            setNext(undefined);
            first.reload();
          }}
          tintColor={colors.brand}
        />
      }
    />
  );
}
