import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Loading } from "@/components/Centered";
import { ChipRow, MoodPicker } from "@/components/MoodPicker";
import { Notice } from "@/components/Notice";
import { Question } from "@/components/Question";
import { Screen } from "@/components/Screen";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { copy } from "@/lib/copy";
import { localDraft } from "@/lib/localDraft";
import { dayWithWeekday, today } from "@/lib/day";
import { WEATHERS, type DraftSuggestion, type Mood, type Weather } from "@/lib/types";
import { colors, font, space } from "@/lib/theme";
import { userMessageFor } from "@/lib/userMessage";

export default function EditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [text, setText] = useState<string | null>(null);
  const [seedWord, setSeedWord] = useState("");
  const [source, setSource] = useState<DraftSuggestion["source"]>("fallback");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // 사용자가 직접 고르는 것들 (안 골라도 된다)
  const [title, setTitle] = useState("");
  const [mood, setMood] = useState<Mood | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);

  async function loadDraft() {
    setLoadFailed(false);
    try {
      // 서버가 AI 실패도 대체 초안(200)으로 돌려주므로, 여기서 실패하는 건 연결 문제뿐이다
      const [saved, server] = await Promise.all([localDraft.get(id), api.getSuggestion(id)]);
      setSeedWord(server.seedWord);
      setSource(server.draft.source);
      setText(saved ?? server.draft.content);
      // 내용에 맞춘 추천 제목. 사용자가 이미 고쳤으면 덮어쓰지 않는다
      setTitle((t) => t || server.draft.title || "");
    } catch {
      setLoadFailed(true);
    }
  }

  useEffect(() => {
    void loadDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function change(value: string) {
    setText(value);
    void localDraft.set(id, value); // 고친 내용은 기기에 바로 보관
  }

  async function save() {
    if (!text?.trim() || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const { diary } = await api.complete(id, text);
      await localDraft.clear(id);
      if (title.trim() || mood || weather) {
        // 일기는 이미 저장됐다. 제목·기분·날씨는 실패해도 일기 보기에서 고칠 수 있다
        await api.updateDiary(diary.id, { title: title.trim() || null, mood, weather }).catch(() => undefined);
      }
      router.dismissAll();
      router.push({ pathname: "/diaries/[id]", params: { id: diary.id } });
    } catch (err) {
      if (err instanceof ApiError && err.kind === "conflict") {
        await localDraft.clear(id);
        router.replace("/diaries");
        return;
      }
      setNotice(userMessageFor(err, copy.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  if (loadFailed) {
    return (
      <Screen>
        <View style={styles.center}>
          <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={loadDraft} />
        </View>
      </Screen>
    );
  }
  if (text === null) return <Loading />;

  return (
    <Screen padded={false}>
      <TopBar left={copy.backToChat} onLeft={() => router.back()} title={dayWithWeekday(today())} right={copy.saveShort} onRight={() => void save()} rightDisabled={!text.trim()} rightBusy={saving} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {seedWord ? <Text style={styles.seed}>“{seedWord}”</Text> : null}
        <Question>{copy.editTitle[source]}</Question>
        <Text style={styles.label}>{copy.titleSuggested}</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={copy.titleOptional}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={copy.titlePlaceholder}
          maxLength={60}
          style={[styles.title, web]}
        />
        <TextInput
          value={text}
          onChangeText={change}
          multiline
          placeholder={copy.editPlaceholder}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel="일기 내용"
          style={[styles.editor, web]}
          textAlignVertical="top"
        />
        <MoodPicker value={mood} onChange={setMood} />
        <View style={styles.extra}>
          <Text style={styles.label}>{copy.weather}</Text>
          <ChipRow items={WEATHERS} value={weather} onChange={setWeather} label={copy.weather} />
        </View>
        {notice ? <Notice message={notice} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !text.trim() || saving, busy: saving }}
          disabled={!text.trim() || saving}
          onPress={() => void save()}
          style={({ pressed }) => [styles.save, (!text.trim() || saving) && styles.off, pressed && styles.pressed]}
        >
          <Text style={styles.saveText}>{saving ? "…" : copy.save}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const web = Platform.OS === "web" ? { outlineWidth: 0 } : null;

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center" },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: 22 },
  seed: { color: colors.subtle, fontWeight: "600", fontSize: font.small, marginBottom: -space.md },
  editor: { minHeight: 200, fontSize: 16, lineHeight: 29, color: colors.body, padding: 16, borderRadius: 16, backgroundColor: colors.muted, marginTop: -space.sm },
  extra: { gap: 10 },
  label: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  title: { height: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.muted, fontSize: 15, color: colors.text },
  save: { height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  saveText: { color: colors.onAccent, fontSize: 15, fontWeight: "600" },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
});
