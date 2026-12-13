import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Loading } from "@/components/Centered";
import { DmBubble, TypingBubble } from "@/components/dm/DmBubble";
import { DmComposer } from "@/components/dm/DmComposer";
import { DmHeader } from "@/components/dm/DmHeader";
import { QuickReplies } from "@/components/dm/QuickReplies";
import { TypingDots } from "@/components/dm/TypingDots";
import { Notice } from "@/components/Notice";
import { Screen } from "@/components/Screen";
import { copy } from "@/lib/copy";
import { dayWithWeekday, toDay } from "@/lib/day";
import { dm, toDmLines, type DmLine } from "@/lib/dm";
import { useConversation } from "@/lib/useConversation";
import { useStaggeredReveal } from "@/lib/useStaggeredReveal";

/** 한마디 대화: 첫 질문과 내 한마디를 카드로, 그다음은 말풍선 */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useConversation(id);
  const [input, setInput] = useState("");
  const list = useRef<FlatList<DmLine>>(null);

  // 첫 두 메시지(오늘의 질문, 내 한마디)는 위 카드로 보여 준다
  const opening = c.messages[0]?.role === "ai" ? c.messages[0] : undefined;
  const seed = opening && c.messages[1]?.role === "user" ? c.messages[1] : undefined;
  const rest = useMemo(() => c.messages.slice(seed ? 2 : 0), [c.messages, seed]);
  const lines = useMemo(() => toDmLines(rest), [rest]);
  const { visible, revealing } = useStaggeredReveal(lines, c.load === "ready", c.fresh);
  const typing = c.sending || revealing;

  async function send(text: string) {
    if (!text.trim() || c.sending) return;
    setInput("");
    const result = await c.send(text);
    if (!result) setInput(text); // 실패해도 쓴 글은 그대로
    if (result === "stop") finish(); // "이제 그만해" → 더 묻지 않고 바로 다듬기
  }

  function finish() {
    router.push({ pathname: "/edit/[id]", params: { id } });
  }
  const scrollToEnd = () => list.current?.scrollToEnd({ animated: true });

  return (
    <Screen padded={false} background={dm.background}>
      <DmHeader onEnd={c.load === "ready" || c.load === "failed" ? finish : undefined} endDisabled={c.sending || c.load !== "ready"} />
      {c.load === "loading" ? <Loading /> : null}
      {c.load === "failed" ? (
        <View style={styles.center}>
          <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={c.retry} />
        </View>
      ) : null}
      {c.load === "completed" ? (
        <View style={styles.center}>
          <Notice message="이미 일기로 남긴 이야기야." actionLabel={copy.tabHome} onAction={() => router.replace("/")} />
        </View>
      ) : null}
      {c.load === "ready" ? (
        <>
          <FlatList
            ref={list}
            data={visible}
            keyExtractor={(l) => l.key}
            renderItem={({ item }) => <DmBubble line={item} />}
            contentContainerStyle={styles.list}
            onContentSizeChange={scrollToEnd}
            onLayout={() => list.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={
              <View style={styles.head}>
                {opening && seed ? (
                  <View style={styles.card}>
                    <Text style={styles.cardQ}>{opening.content}</Text>
                    <Text style={styles.cardA}>“{seed.content}”</Text>
                  </View>
                ) : null}
                {c.messages[0] ? <Text style={styles.date}>{dayWithWeekday(toDay(new Date(c.messages[0].created_at)))}</Text> : null}
              </View>
            }
            ListFooterComponent={
              <>
                {typing ? (
                  <TypingBubble>
                    <TypingDots />
                  </TypingBubble>
                ) : null}
                {c.suggestFinish && !typing ? (
                  <View style={styles.endCard}>
                    <Text style={styles.endQ}>{copy.chatEndQuestion}</Text>
                    <Text style={styles.endHint}>{copy.finishHint}</Text>
                    <Pressable accessibilityRole="button" onPress={finish} style={({ pressed }) => [styles.endBtn, pressed && styles.pressed]}>
                      <Text style={styles.endBtnText}>{copy.finish}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            }
          />
          <View style={styles.bottom}>
            {c.notice ? <Notice message={c.notice} /> : null}
            {!typing ? <QuickReplies choices={c.choices} onPick={send} disabled={c.sending} /> : null}
            <DmComposer value={input} onChange={setInput} onSend={() => send(input)} disabled={c.sending} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", paddingHorizontal: 24 },
  list: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },
  head: { alignItems: "center", gap: 12, marginBottom: 8 },
  card: { alignItems: "center", paddingVertical: 14, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: dm.border, maxWidth: 300 },
  cardQ: { fontSize: 12, color: dm.meta, textAlign: "center" },
  cardA: { fontSize: 16, fontWeight: "600", lineHeight: 24, marginTop: 4, color: dm.aiText, textAlign: "center" },
  date: { fontSize: 11, color: dm.meta },
  endCard: { marginTop: 6, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: dm.border, alignItems: "center", gap: 10 },
  endQ: { fontSize: 13, color: "#444444" },
  endHint: { fontSize: 12, color: dm.meta, textAlign: "center" },
  endBtn: { height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: dm.userBubble, justifyContent: "center" },
  endBtnText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },
  pressed: { opacity: 0.8 },
  bottom: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
});
