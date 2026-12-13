import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

/** AI가 준 단어 선택지 (최대 3개). 흰 알약 버튼 */
export function QuickReplies({ choices, onPick, disabled }: { choices: string[]; onPick: (c: string) => void; disabled: boolean }) {
  if (choices.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
      {choices.slice(0, 3).map((choice) => (
        <Pressable
          key={choice}
          accessibilityRole="button"
          onPress={() => onPick(choice)}
          disabled={disabled}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
        >
          <Text style={styles.label}>{choice}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingBottom: 10 },
  chip: { height: 34, borderRadius: 17, borderWidth: 1, borderColor: "#E4E4E2", backgroundColor: "#FFFFFF", paddingHorizontal: 14, justifyContent: "center" },
  pressed: { backgroundColor: "#F4F4F3" },
  label: { color: "#333333", fontSize: 13 },
});
