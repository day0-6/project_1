import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/lib/theme";

/** 쓰기·그림 화면 위쪽: 왼쪽 글자 버튼, 가운데 제목, 오른쪽 먹색 알약 버튼 */
export function TopBar({ left, onLeft, title, right, onRight, rightDisabled, rightBusy }: {
  left: string;
  onLeft: () => void;
  title: string;
  right?: string;
  onRight?: () => void;
  rightDisabled?: boolean;
  rightBusy?: boolean;
}) {
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" onPress={onLeft} style={styles.left} hitSlop={6}>
        <Text style={styles.leftText}>{left}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {right && onRight ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: rightDisabled || rightBusy, busy: rightBusy }}
          disabled={rightDisabled || rightBusy}
          onPress={onRight}
          style={({ pressed }) => [styles.right, (rightDisabled || rightBusy) && styles.off, pressed && styles.pressed]}
        >
          <Text style={styles.rightText}>{rightBusy ? "…" : right}</Text>
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <View style={styles.toolbar}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingHorizontal: 16, paddingBottom: 8 },
  left: { height: 44, paddingHorizontal: 8, justifyContent: "center", minWidth: 64 },
  leftText: { fontSize: 16, color: "#444444" },
  title: { flex: 1, textAlign: "center", fontSize: 15, fontWeight: "600", color: colors.text },
  right: { height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.accent, justifyContent: "center", minWidth: 64, alignItems: "center" },
  rightText: { fontSize: 15, fontWeight: "600", color: colors.onAccent },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  spacer: { minWidth: 64 },
  toolbar: { flexDirection: "row", alignItems: "center", gap: 4, borderTopWidth: 1, borderTopColor: "#EFEFEE", paddingTop: 10, paddingHorizontal: 16, paddingBottom: 10 },
});
