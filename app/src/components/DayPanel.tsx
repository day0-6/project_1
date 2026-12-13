import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "@/lib/copy";
import { dayWithWeekday } from "@/lib/day";
import { diaryTitle } from "@/lib/diary";
import { useDiaryPhoto } from "@/lib/photos";
import { colors } from "@/lib/theme";
import type { Diary } from "@/lib/types";
import { CrayonDrawing } from "./CrayonDrawing";
import { Icon } from "./Icon";

/** 달력에서 고른 날: 그날 일기, 없으면 '이 날의 일기 쓰기' */
export function DayPanel({ day, today, diaries, large = false }: { day: string; today: string; diaries: Diary[]; large?: boolean }) {
  return (
    <View>
      <Text style={[styles.label, { fontSize: large ? 13 : 12 }]}>
        {dayWithWeekday(day)}
        {day === today ? copy.todayMark : ""}
      </Text>
      {diaries.map((d) => (
        <DayRow key={d.id} diary={d} large={large} />
      ))}
      {diaries.length === 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/write", params: { day } })}
          style={({ pressed }) => [styles.write, { height: large ? 76 : 56 }, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} color={colors.notice} />
          <Text style={[styles.writeText, { fontSize: large ? 14 : 13 }]}>{copy.writeThisDay}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function DayRow({ diary, large }: { diary: Diary; large: boolean }) {
  const photo = useDiaryPhoto(diary.id, diary.has_photo);
  const thumb = large ? 52 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/diaries/[id]", params: { id: diary.id } })}
      style={({ pressed }) => [styles.entry, { padding: large ? 12 : 10, borderRadius: large ? 16 : 14 }, pressed && styles.pressed]}
    >
      <View style={[styles.thumb, { width: thumb, height: thumb, borderRadius: large ? 12 : 10 }]}>
        {photo ? <PhotoFill uri={photo} /> : diary.drawing ? <CrayonDrawing drawing={diary.drawing} /> : null}
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { fontSize: large ? 15 : 14 }]} numberOfLines={1}>
          {diaryTitle(diary)}
        </Text>
        {diary.mood || diary.weather ? <Text style={styles.sub}>{[diary.mood, diary.weather].filter(Boolean).join(" · ")}</Text> : null}
      </View>
      <Icon name="chevronRight" size={16} color={colors.subtle} strokeWidth={2.2} />
    </Pressable>
  );
}

function PhotoFill({ uri }: { uri: string }) {
  return <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />;
}

const styles = StyleSheet.create({
  label: { color: colors.subtle, paddingHorizontal: 4 },
  entry: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8, backgroundColor: colors.muted },
  pressed: { opacity: 0.75 },
  thumb: { backgroundColor: "#DCDCDA", overflow: "hidden" },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontWeight: "600", color: colors.text },
  sub: { fontSize: 12, color: colors.subtle },
  write: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.dashed,
  },
  writeText: { color: colors.notice },
});
