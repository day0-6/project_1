import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "@/lib/copy";
import { diaryDay, shortDay } from "@/lib/day";
import { diaryTitle } from "@/lib/diary";
import { preview } from "@/lib/format";
import { useDiaryPhoto } from "@/lib/photos";
import { colors } from "@/lib/theme";
import type { Diary } from "@/lib/types";
import { CrayonDrawing } from "./CrayonDrawing";

const PHOTO_HEIGHTS = [210, 150, 240];

/** 홈 '최근 기록'의 카드 하나: 사진 > 그림 > 글 순서로 보여 준다 */
export function FeedCard({ diary, index }: { diary: Diary; index: number }) {
  const photo = useDiaryPhoto(diary.id, diary.has_photo);
  const date = shortDay(diaryDay(diary));
  const title = diaryTitle(diary);
  const open = () => router.push({ pathname: "/diaries/[id]", params: { id: diary.id } });

  if (diary.has_photo) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${date}`} onPress={open} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
        <View style={[styles.photo, { height: PHOTO_HEIGHTS[index % PHOTO_HEIGHTS.length] }]}>
          {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
        </View>
        <Caption title={title} meta={[date, diary.mood].filter(Boolean).join(" · ")} />
      </Pressable>
    );
  }

  if (diary.drawing) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${copy.drawTitle}: ${title}, ${date}`}
        onPress={() => router.push({ pathname: "/picture/[id]", params: { id: diary.id } })}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      >
        <View style={styles.paper}>
          <CrayonDrawing drawing={diary.drawing} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{copy.drawTitle}</Text>
          </View>
        </View>
        <Caption title={title} meta={[date, diary.weather].filter(Boolean).join(" · ")} />
      </Pressable>
    );
  }

  const soft = index % 2 === 0;
  const hasTitle = Boolean(diary.title || diary.seed_word);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.item, styles.textCard, soft ? styles.soft : styles.outline, pressed && styles.pressed]}
    >
      <Text style={styles.meta}>{[date, diary.mood].filter(Boolean).join(" · ")}</Text>
      {hasTitle ? <Text style={styles.textTitle}>{title}</Text> : null}
      <Text style={[styles.body, !hasTitle && styles.quote]} numberOfLines={4}>
        {hasTitle ? preview(diary.content, 80) : `“${preview(diary.content, 80)}”`}
      </Text>
    </Pressable>
  );
}

function Caption({ title, meta }: { title: string; meta: string }) {
  return (
    <View style={styles.caption}>
      <Text style={styles.captionTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.captionMeta}>{meta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { marginBottom: 18 },
  pressed: { opacity: 0.75 },
  photo: { borderRadius: 16, backgroundColor: "#E6E6E4", overflow: "hidden" },
  paper: { borderRadius: 16, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.border, overflow: "hidden", aspectRatio: 342 / 280 },
  badge: { position: "absolute", left: 8, top: 8, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: colors.accent, justifyContent: "center" },
  badgeText: { color: colors.onAccent, fontSize: 11, fontWeight: "600" },
  caption: { paddingTop: 8, paddingHorizontal: 4 },
  captionTitle: { fontSize: 14, fontWeight: "600", lineHeight: 19, color: colors.text },
  captionMeta: { fontSize: 12, color: colors.subtle, marginTop: 3 },
  textCard: { padding: 16, borderRadius: 16 },
  soft: { backgroundColor: colors.muted },
  outline: { borderWidth: 1, borderColor: colors.border },
  meta: { fontSize: 12, color: colors.subtle },
  textTitle: { fontSize: 15, fontWeight: "600", lineHeight: 21, marginTop: 8, color: colors.text },
  body: { fontSize: 13, lineHeight: 21, color: colors.notice, marginTop: 6 },
  quote: { color: colors.body, marginTop: 8 },
});
