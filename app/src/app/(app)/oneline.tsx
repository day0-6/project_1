import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Loading } from "@/components/Centered";
import { Icon } from "@/components/Icon";
import { Notice } from "@/components/Notice";
import { TabScreen } from "@/components/TabScreen";
import { api } from "@/lib/api";
import { conversationCache } from "@/lib/conversationCache";
import { copy } from "@/lib/copy";
import { dayWithWeekday, fromDay, today as todayOf, toDay, weekday } from "@/lib/day";
import { colors } from "@/lib/theme";
import type { SessionSummary } from "@/lib/types";
import { useRemote } from "@/lib/useRemote";
import { userMessageFor } from "@/lib/userMessage";

const MAX = 40;

/** 한마디: 오늘의 질문에 한 문장으로 답하면 AI가 질문을 이어 간다 */
export default function OneLineScreen() {
  const fetcher = useCallback(async () => {
    const [{ sessions }, { diaries }] = await Promise.all([api.listSessions(), api.listDiaries()]);
    const diaryOf = new Map(diaries.filter((d) => d.session_id).map((d) => [d.session_id as string, d.id]));
    return { sessions, diaryOf };
  }, []);
  const { state, reload } = useRemote(fetcher);
  const today = todayOf();
  // 날마다 새 질문: 서버가 그날의 질문 순서를 준다. 못 받으면 기본 질문들
  const [questions, setQuestions] = useState<readonly string[]>(copy.dailyQuestions);
  const [qi, setQi] = useState(0);
  useEffect(() => {
    let active = true;
    api
      .dailyQuestions(today)
      .then(({ questions: qs }) => {
        if (active && qs.length > 0) {
          setQuestions(qs);
          setQi(0);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [today]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const question = questions[qi % questions.length] ?? questions[0];
  const trimmed = text.trim();

  async function start() {
    if (!trimmed || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const conversation = await api.startSession(trimmed, question);
      conversationCache.put(conversation);
      setText("");
      router.push({ pathname: "/chat/[id]", params: { id: conversation.session.id } });
    } catch (err) {
      setNotice(userMessageFor(err, copy.loadFailed));
    } finally {
      setBusy(false);
    }
  }

  function open(s: SessionSummary, diaryId: string | undefined) {
    if (diaryId) router.push({ pathname: "/diaries/[id]", params: { id: diaryId } });
    else router.push({ pathname: "/chat/[id]", params: { id: s.id } });
  }

  return (
    <TabScreen tab="oneline">
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.headTexts}>
          <Text style={styles.sub}>{copy.oneLineSubtitle}</Text>
          <Text accessibilityRole="header" style={styles.h1}>
            {copy.oneLineTitle}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardSmall}>
              {dayWithWeekday(today)} · {copy.todaysQuestion}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={copy.otherQuestion} onPress={() => setQi(qi + 1)} hitSlop={6} style={styles.shuffle}>
              <Icon name="shuffle" size={16} color={colors.onAccent} />
            </Pressable>
          </View>
          <Text accessibilityRole="header" style={styles.question}>
            {question}
          </Text>
          <View style={styles.inputPill}>
            <TextInput
              value={text}
              onChangeText={(v) => setText(v.slice(0, MAX))}
              maxLength={MAX}
              placeholder={copy.oneLinePlaceholder}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={copy.oneLineLabel}
              returnKeyType="send"
              onSubmitEditing={() => void start()}
              style={styles.input}
            />
            <Text style={styles.count}>
              {text.length}/{MAX}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.oneLineSend}
              accessibilityState={{ disabled: !trimmed || busy, busy }}
              disabled={!trimmed || busy}
              onPress={() => void start()}
              style={[styles.send, (!trimmed || busy) && styles.off]}
            >
              <Icon name="send" size={18} color={colors.onAccent} strokeWidth={2.4} />
            </Pressable>
          </View>
          <Text style={styles.caption}>{copy.oneLineCaption}</Text>
        </View>
        {notice ? <Notice message={notice} /> : null}

        <View style={styles.listHead}>
          <Text accessibilityRole="header" style={styles.h2}>
            {copy.pastLines}
          </Text>
          {state.status === "ready" ? <Text style={styles.countAll}>{state.data.sessions.length}개</Text> : null}
        </View>
        {state.status === "loading" ? <Loading /> : null}
        {state.status === "failed" ? <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={reload} /> : null}
        {state.status === "ready" && state.data.sessions.length === 0 ? <Text style={styles.empty}>{copy.pastEmpty}</Text> : null}
        {state.status === "ready"
          ? state.data.sessions.map((s) => {
              const day = toDay(new Date(s.created_at));
              const diaryId = state.data.diaryOf.get(s.id);
              return (
                <Pressable key={s.id} accessibilityRole="button" onPress={() => open(s, diaryId)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <View style={styles.dateCol}>
                    <Text style={styles.dateNum}>{fromDay(day).getDate()}</Text>
                    <Text style={styles.dateWd}>{weekday(day)}</Text>
                  </View>
                  <View style={styles.rowTexts}>
                    <Text style={styles.rowText}>{s.seed_word}</Text>
                    <Text style={styles.rowSub}>{diaryId ? copy.lineDone(s.answer_count) : copy.lineOpen(s.answer_count)}</Text>
                  </View>
                </Pressable>
              );
            })
          : null}
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 100 },
  headTexts: { gap: 4 },
  sub: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  h1: { fontSize: 34, fontWeight: "700", letterSpacing: -1, color: colors.text },
  card: { marginTop: 22, padding: 18, borderRadius: 20, backgroundColor: colors.accent, gap: 14 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardSmall: { fontSize: 12, color: "#BDBDBD" },
  shuffle: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  question: { fontSize: 18, fontWeight: "600", lineHeight: 25, color: colors.onAccent },
  inputPill: { flexDirection: "row", alignItems: "center", gap: 8, height: 48, paddingLeft: 16, paddingRight: 6, borderRadius: 24, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, fontSize: 15, color: colors.text, ...(Platform.OS === "web" ? { outlineWidth: 0 } : null) },
  count: { fontSize: 11, color: colors.subtle },
  send: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.35 },
  caption: { fontSize: 12, color: "#BDBDBD", textAlign: "center" },
  listHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 28, marginBottom: 6 },
  h2: { fontSize: 17, fontWeight: "700", color: colors.text },
  countAll: { fontSize: 12, color: colors.subtle },
  empty: { paddingVertical: 16, fontSize: 14, color: colors.subtle },
  row: { flexDirection: "row", gap: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.6 },
  dateCol: { width: 36, alignItems: "center" },
  dateNum: { fontSize: 20, fontWeight: "700", lineHeight: 22, color: colors.text },
  dateWd: { fontSize: 11, color: colors.subtle, marginTop: 2 },
  rowTexts: { flex: 1, minWidth: 0, gap: 4, paddingTop: 1 },
  rowText: { fontSize: 16, lineHeight: 24, color: colors.text },
  rowSub: { fontSize: 12, color: colors.subtle },
});
