import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Cell } from "@/lib/day";
import { shortDay } from "@/lib/day";
import { colors } from "@/lib/theme";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

type Props = {
  cells: Cell[];
  selected: string;
  today: string;
  /** 기록이 있는 날 (점 표시) */
  marked: Set<string>;
  onPick: (day: string) => void;
  /** 이 달이 아닌 날은 회색 (주 보기에서 지난달) */
  month?: string;
  large?: boolean;
};

/** 달력 칸. 기록이 있는 날엔 점 하나. 연속 기록 같은 표시는 하지 않는다 (원칙 4). */
export function MonthGrid({ cells, selected, today, marked, onPick, month, large = false }: Props) {
  const h = large ? 46 : 44;
  const circle = large ? 40 : 36;
  const fontSize = large ? 15 : 14;
  return (
    <View>
      <View style={styles.row}>
        {WEEK.map((w) => (
          <Text key={w} style={[styles.week, { fontSize: large ? 12 : 11 }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={[styles.grid, { rowGap: large ? 4 : 2, marginTop: large ? 8 : 4 }]}>
        {cells.map((c, i) => {
          if (!c) return <View key={`b${i}`} style={[styles.cell, { height: h }]} />;
          const sel = c.day === selected;
          const future = c.day > today;
          const other = month !== undefined && !c.day.startsWith(month);
          const has = marked.has(c.day);
          return (
            <Pressable
              key={c.day}
              accessibilityRole="button"
              accessibilityLabel={`${shortDay(c.day)}${has ? ", 기록 있음" : ""}`}
              accessibilityState={{ selected: sel, disabled: future }}
              disabled={future}
              onPress={() => onPick(c.day)}
              style={[styles.cell, { height: h }]}
            >
              {sel ? (
                <View style={[styles.selCircle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
                  <Text style={[styles.selText, { fontSize }]}>{c.n}</Text>
                </View>
              ) : (
                <>
                  <Text
                    style={{
                      fontSize,
                      fontWeight: c.day === today ? "700" : "400",
                      color: future ? colors.faint : other ? colors.subtle : colors.text,
                    }}
                  >
                    {c.n}
                  </Text>
                  <View style={[styles.dot, { opacity: has ? 1 : 0 }]} />
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  week: { flex: 1, textAlign: "center", fontWeight: "500", color: colors.subtle },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, alignItems: "center", justifyContent: "center", gap: 3 },
  selCircle: { backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  selText: { color: colors.onAccent, fontWeight: "600" },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent },
});
