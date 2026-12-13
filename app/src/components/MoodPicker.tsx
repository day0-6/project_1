import { Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "@/lib/copy";
import { colors } from "@/lib/theme";
import { MOODS, type Mood } from "@/lib/types";

const DOT: Record<Mood, number> = { 최고: 1, 좋음: 0.75, 평온: 0.5, 지침: 0.3, 우울: 0.15 };

/** "지금 기분은" 다섯 칸. 한 번 더 누르면 풀린다 (안 골라도 된다) */
export function MoodPicker({ value, onChange }: { value: Mood | null; onChange: (m: Mood | null) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>{copy.moodQuestion}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={copy.moodQuestion} style={styles.row}>
        {MOODS.map((m) => {
          const on = m === value;
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={m}
              onPress={() => onChange(on ? null : m)}
              style={[styles.mood, on && styles.on]}
            >
              <View style={[styles.dot, { opacity: DOT[m], backgroundColor: on ? colors.onAccent : colors.accent }]} />
              <Text style={[styles.text, on && styles.textOn]}>{m}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** 작은 알약 선택지 (날씨 등) */
export function ChipRow<T extends string>({ items, value, onChange, label }: { items: readonly T[]; value: T | null; onChange: (v: T | null) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
      {items.map((it) => {
        const on = it === value;
        return (
          <Pressable
            key={it}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? null : it)}
            style={[styles.chip, on && styles.on]}
          >
            <Text style={[styles.chipText, on && styles.textOn]}>{it}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Tag({ text }: { text: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  label: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  row: { flexDirection: "row", gap: 8 },
  mood: { flex: 1, height: 64, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", gap: 4 },
  on: { borderColor: colors.accent, backgroundColor: colors.accent },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { fontSize: 12, fontWeight: "500", color: "#333333" },
  textOn: { color: colors.onAccent, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: "#E4E4E2", backgroundColor: colors.surface, justifyContent: "center" },
  chipText: { fontSize: 13, color: "#333333" },
  tag: { height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.muted, justifyContent: "center" },
  tagText: { fontSize: 12, fontWeight: "500", color: "#333333" },
});
