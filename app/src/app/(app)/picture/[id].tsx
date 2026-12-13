import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading } from "@/components/Centered";
import { CrayonDrawing } from "@/components/CrayonDrawing";
import { FloatingBar } from "@/components/EntryHero";
import { Icon } from "@/components/Icon";
import { Tag } from "@/components/MoodPicker";
import { Notice } from "@/components/Notice";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { diaryDay, longDay } from "@/lib/day";
import { diaryTitle } from "@/lib/diary";
import { colors } from "@/lib/theme";
import { useRemote } from "@/lib/useRemote";

/** 그림일기 보기: 그림을 크게, 아래에 일기 */
export default function PictureScreen() {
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
  const diary = state.data;
  const title = diaryTitle(diary);
  const draw = () => router.push({ pathname: "/draw/[id]", params: { id: diary.id } });

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.inner}>
          <View style={styles.hero}>
            <View style={[styles.frame, !diary.drawing && styles.empty]}>
              {diary.drawing ? (
                <CrayonDrawing drawing={diary.drawing} accessibilityLabel={copy.drawingOf(title)} />
              ) : (
                <Pressable accessibilityRole="button" onPress={draw} style={styles.emptyInner}>
                  <Icon name="brush" size={28} color={colors.subtle} strokeWidth={1.6} />
                  <Text style={styles.emptyText}>{copy.drawNone}</Text>
                </Pressable>
              )}
            </View>
          </View>
          <View style={styles.article}>
            <Text style={styles.meta}>
              {longDay(diaryDay(diary))} · {copy.drawTitle}
            </Text>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {diary.weather || diary.mood ? (
              <View style={styles.tags}>
                {diary.weather ? <Tag text={`날씨 · ${diary.weather}`} /> : null}
                {diary.mood ? <Tag text={diary.mood} /> : null}
              </View>
            ) : null}
            <Text selectable style={styles.body}>
              {diary.content}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/diaries/[id]", params: { id: diary.id } })} style={styles.link}>
              <Text style={styles.linkText}>일기 전체 보기</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <FloatingBar />
      <SafeAreaView edges={["bottom"]} style={styles.bottom} pointerEvents="box-none">
        <View style={styles.bottomRow}>
          <Pressable accessibilityRole="button" onPress={draw} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
            <Icon name="pencil" size={18} color={colors.onAccent} />
            <Text style={styles.ctaText}>{diary.drawing ? copy.drawRedo : copy.drawAdd}</Text>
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
  hero: { paddingTop: 104, paddingBottom: 44, paddingHorizontal: 24, backgroundColor: colors.muted, alignItems: "center" },
  frame: { width: "100%", maxWidth: 342, aspectRatio: 342 / 280, borderRadius: 20, backgroundColor: colors.paper, overflow: "hidden" },
  empty: { borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed },
  emptyInner: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyText: { fontSize: 14, color: colors.subtle },
  article: { flexGrow: 1, marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.surface, paddingTop: 28, paddingHorizontal: 24, paddingBottom: 120 },
  meta: { fontSize: 13, color: colors.subtle },
  title: { marginTop: 10, fontSize: 26, fontWeight: "700", lineHeight: 34, letterSpacing: -0.8, color: colors.text },
  tags: { flexDirection: "row", gap: 6, marginTop: 14 },
  body: { marginTop: 22, fontSize: 16, lineHeight: 29, color: colors.body },
  link: { marginTop: 16, minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { fontSize: 14, color: colors.subtle, textDecorationLine: "underline" },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bottomRow: { paddingHorizontal: 24, paddingBottom: 24, width: "100%", maxWidth: 560, alignSelf: "center" },
  cta: { height: 52, borderRadius: 26, backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.8 },
  ctaText: { fontSize: 15, fontWeight: "600", color: colors.onAccent },
});
