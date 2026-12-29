import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading } from "@/components/Centered";
import { CrayonDrawing } from "@/components/CrayonDrawing";
import { FloatingBar } from "@/components/EntryHero";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { Tag } from "@/components/MoodPicker";
import { Notice } from "@/components/Notice";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { clock, diaryDay, longDay } from "@/lib/day";
import { diaryTitle } from "@/lib/diary";
import { photoCache, useDiaryPhoto } from "@/lib/photos";
import { colors } from "@/lib/theme";
import type { Diary } from "@/lib/types";
import { useRemote } from "@/lib/useRemote";
import { userMessageFor } from "@/lib/userMessage";

/** 일기 보기: 사진(없으면 그림)을 위에, 아래에 글 */
export default function DiaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fetcher = useCallback(async () => (await api.getDiary(id)).diary, [id]);
  const { state, reload } = useRemote(fetcher);

  if (state.status === "loading") return <Loading />;
  if (state.status === "failed") {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.pad}>
          <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={reload} />
        </View>
      </SafeAreaView>
    );
  }
  return <Entry key={state.data.id} initial={state.data} />;
}

function Entry({ initial }: { initial: Diary }) {
  const [diary, setDiary] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const photo = useDiaryPhoto(diary.id, diary.has_photo);
  // 그림을 그리고 돌아오면 다시 불러온 일기를 화면에 반영한다
  useEffect(() => setDiary(initial), [initial]);
  const day = diaryDay(diary);
  const title = diaryTitle(diary);
  const paragraphs = diary.content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const draw = () => router.push({ pathname: "/draw/[id]", params: { id: diary.id } });

  async function toggleFavorite() {
    const next = !diary.favorite;
    setDiary({ ...diary, favorite: next });
    try {
      await api.updateDiary(diary.id, { favorite: next });
    } catch {
      setDiary((d) => ({ ...d, favorite: !next }));
    }
  }

  async function remove() {
    setBusy(true);
    setNotice(null);
    try {
      await api.deleteDiary(diary.id);
      photoCache.forget(diary.id);
      router.dismissTo("/");
    } catch (err) {
      setNotice(userMessageFor(err, copy.deleteFailed));
      setBusy(false);
    }
  }

  const hero = photo || diary.has_photo ? "photo" : diary.drawing ? "drawing" : null;

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.inner}>
          {hero === "photo" ? (
            <View style={styles.photoHero}>
              {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={`${title} 사진`} /> : null}
            </View>
          ) : null}
          {hero === "drawing" && diary.drawing ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${copy.drawTitle} 크게 보기`} onPress={() => router.push({ pathname: "/picture/[id]", params: { id: diary.id } })} style={styles.drawHero}>
              <View style={styles.drawFrame}>
                <CrayonDrawing drawing={diary.drawing} accessibilityLabel={copy.drawingOf(title)} />
              </View>
            </Pressable>
          ) : null}
          <View style={[styles.article, hero ? styles.overlap : styles.noHero]}>
            <Text style={styles.meta}>
              {longDay(day)} · {clock(diary.created_at)}
            </Text>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {diary.mood || diary.weather || diary.place ? (
              <View style={styles.tags}>
                {diary.mood ? <Tag text={diary.mood} /> : null}
                {diary.weather ? <Tag text={diary.weather} /> : null}
                {diary.place ? <Tag text={diary.place} /> : null}
              </View>
            ) : null}
            <View style={styles.body}>
              {paragraphs.map((p, i) => (
                <Text key={i} selectable style={styles.paragraph}>
                  {p}
                </Text>
              ))}
            </View>
            {hero === "photo" && diary.drawing ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${copy.drawTitle} 크게 보기`} onPress={() => router.push({ pathname: "/picture/[id]", params: { id: diary.id } })} style={styles.inlineDrawing}>
                <CrayonDrawing drawing={diary.drawing} accessibilityLabel={copy.drawingOf(title)} />
              </Pressable>
            ) : null}
            {confirm ? (
              <View style={styles.confirm}>
                <Text style={styles.confirmText}>{copy.deleteConfirm}</Text>
                <View style={styles.confirmRow}>
                  <Pressable accessibilityRole="button" onPress={() => setConfirm(false)} style={[styles.pill, styles.pillSoft]}>
                    <Text style={styles.pillSoftText}>{copy.deleteNo}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={() => void remove()} style={[styles.pill, styles.pillDark]}>
                    <Text style={styles.pillDarkText}>{busy ? "…" : copy.deleteYes}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
            {notice ? <Notice message={notice} /> : null}
          </View>
        </View>
      </ScrollView>
      <FloatingBar
        right={<IconButton icon="heart" label={copy.favorite} tone="glass" filled={diary.favorite} pressed={diary.favorite} onPress={() => void toggleFavorite()} />}
        menu={[
          { label: diary.drawing ? copy.drawEdit : copy.drawAdd, onPress: draw },
          { label: copy.deleteDiary, onPress: () => setConfirm(true) },
        ]}
      />
      <SafeAreaView edges={["bottom"]} style={styles.bottom} pointerEvents="box-none">
        <View style={styles.bottomRow}>
          <IconButton icon="pencil" label={diary.drawing ? copy.drawEdit : copy.drawAdd} tone="soft" size={52} onPress={draw} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/write", params: { id: diary.id } })}
            style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
          >
            <Icon name="edit" size={18} color={colors.onAccent} />
            <Text style={styles.editText}>{copy.edit}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  pad: { padding: 24 },
  scrollContent: { flexGrow: 1 },
  inner: { width: "100%", maxWidth: 560, alignSelf: "center", flexGrow: 1 },
  photoHero: { height: 440, backgroundColor: "#E6E6E4" },
  drawHero: { paddingTop: 104, paddingBottom: 44, paddingHorizontal: 24, backgroundColor: colors.muted, alignItems: "center" },
  drawFrame: { width: "100%", maxWidth: 342, aspectRatio: 342 / 280, borderRadius: 20, backgroundColor: colors.paper, overflow: "hidden" },
  article: { flexGrow: 1, backgroundColor: colors.surface, paddingTop: 28, paddingHorizontal: 24, paddingBottom: 140 },
  overlap: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  noHero: { paddingTop: 84 },
  meta: { fontSize: 13, color: colors.subtle },
  title: { marginTop: 10, fontSize: 26, fontWeight: "700", lineHeight: 34, letterSpacing: -0.8, color: colors.text },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 14 },
  body: { marginTop: 22, gap: 16 },
  paragraph: { fontSize: 16, lineHeight: 29, color: colors.body },
  inlineDrawing: { marginTop: 24, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper, overflow: "hidden", aspectRatio: 342 / 280 },
  confirm: { marginTop: 24, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, gap: 12 },
  confirmText: { fontSize: 14, color: colors.notice, lineHeight: 20 },
  confirmRow: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  pill: { height: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: "center" },
  pillSoft: { backgroundColor: colors.muted },
  pillSoftText: { fontSize: 14, fontWeight: "600", color: colors.text },
  pillDark: { backgroundColor: colors.accent },
  pillDarkText: { fontSize: 14, fontWeight: "600", color: colors.onAccent },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bottomRow: { flexDirection: "row", gap: 10, paddingHorizontal: 24, paddingBottom: 24, width: "100%", maxWidth: 560, alignSelf: "center" },
  edit: { flex: 1, height: 52, borderRadius: 26, backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.8 },
  editText: { fontSize: 15, fontWeight: "600", color: colors.onAccent },
});
