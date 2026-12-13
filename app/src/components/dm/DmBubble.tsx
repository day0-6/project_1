import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { dm, type DmLine } from "@/lib/dm";

const BIG = 20;
const SMALL = 6;

/** 말풍선: AI는 왼쪽 회색, 나는 오른쪽 먹색. 묶음의 마지막 말풍선만 꼬리 쪽 모서리를 작게 깎는다. */
export function DmBubble({ line }: { line: DmLine }) {
  const isAi = line.role === "ai";
  const corner = isAi ? { borderBottomLeftRadius: line.last ? SMALL : BIG } : { borderBottomRightRadius: line.last ? SMALL : BIG };
  return (
    <View style={[styles.row, isAi ? styles.rowAi : styles.rowUser, line.last && styles.groupEnd]}>
      <View style={[styles.bubble, isAi ? styles.ai : styles.user, corner]}>
        <Text lineBreakStrategyIOS="hangul-word" style={[styles.text, isAi ? styles.aiText : styles.userText]}>
          {line.text}
        </Text>
      </View>
    </View>
  );
}

export function TypingBubble({ children }: { children: ReactNode }) {
  return (
    <View style={[styles.row, styles.rowAi, styles.groupEnd]}>
      <View style={[styles.bubble, styles.ai, styles.typing]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", marginTop: 4 },
  rowAi: { justifyContent: "flex-start" },
  rowUser: { justifyContent: "flex-end" },
  groupEnd: { marginBottom: 8 },
  bubble: { maxWidth: "78%", borderRadius: BIG, paddingHorizontal: 16, paddingVertical: 12 },
  ai: { backgroundColor: dm.aiBubble },
  user: { backgroundColor: dm.userBubble },
  text: { fontSize: 15, lineHeight: 23 },
  aiText: { color: dm.aiText },
  userText: { color: dm.userText },
  typing: { paddingVertical: 16, paddingHorizontal: 18, borderBottomLeftRadius: SMALL },
});
