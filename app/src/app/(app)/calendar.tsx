import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { DayPanel } from "@/components/DayPanel";
import { IconButton } from "@/components/IconButton";
import { MonthGrid } from "@/components/MonthGrid";
import { Notice } from "@/components/Notice";
import { TabScreen } from "@/components/TabScreen";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { addMonths, fromDay, monthCells, streak, today as todayOf } from "@/lib/day";
import { byDay } from "@/lib/diary";
import { colors } from "@/lib/theme";
import { useRemote } from "@/lib/useRemote";

const pad = (n: number) => String(n).padStart(2, "0");

/** 캘린더: 달마다 기록한 날에 점, 이번 달 기록 수와 연속 기록 */
export default function CalendarScreen() {
  const fetcher = useCallback(async () => (await api.listDiaries()).diaries, []);
  const { state, reload } = useRemote(fetcher);
  const today = todayOf();
  const t = fromDay(today);
  const [ym, setYm] = useState({ year: t.getFullYear(), month: t.getMonth() + 1 });
  const [selected, setSelected] = useState(today);

  const days = useMemo(() => byDay(state.status === "ready" ? state.data : []), [state]);
  const prefix = `${ym.year}-${pad(ym.month)}`;
  const count = [...days.entries()].filter(([d]) => d.startsWith(prefix)).reduce((n, [, list]) => n + list.length, 0);
  const run = streak(new Set(days.keys()), today);
  const isThisMonth = today.startsWith(prefix);

  function move(delta: number) {
    const next = addMonths(ym.year, ym.month, delta);
    setYm(next);
    const p = `${next.year}-${pad(next.month)}`;
    const marked = [...days.keys()].filter((d) => d.startsWith(p)).sort();
    setSelected(today.startsWith(p) ? today : (marked.at(-1) ?? `${p}-01`));
  }

  return (
    <TabScreen tab="calendar">
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={styles.headTexts}>
            <Text style={styles.year}>{ym.year}</Text>
            <Text accessibilityRole="header" style={styles.h1}>
              {ym.month}월
            </Text>
          </View>
          <View style={styles.nav}>
            <IconButton icon="chevronLeft" label={copy.prevMonth} onPress={() => move(-1)} />
            <IconButton icon="chevronRight" label={copy.nextMonth} onPress={() => move(1)} disabled={isThisMonth || prefix > today} />
          </View>
        </View>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>{copy.monthCount}</Text>
            <Text style={styles.statValue}>
              {count}
              <Text style={styles.statUnit}>{copy.countUnit}</Text>
            </Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>{copy.streak}</Text>
            <Text style={styles.statValue}>
              {run}
              <Text style={styles.statUnit}>{copy.streakUnit}</Text>
            </Text>
          </View>
        </View>
        {state.status === "failed" ? <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={reload} /> : null}
        <View style={styles.grid}>
          <MonthGrid cells={monthCells(ym.year, ym.month)} selected={selected} today={today} marked={new Set(days.keys())} onPick={setSelected} large />
        </View>
        <View style={styles.panel}>
          <DayPanel day={selected} today={today} diaries={days.get(selected) ?? []} large />
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 100 },
  header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  headTexts: { gap: 4 },
  year: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  h1: { fontSize: 34, fontWeight: "700", letterSpacing: -1, color: colors.text },
  nav: { flexDirection: "row", gap: 6 },
  stats: { flexDirection: "row", gap: 8, marginTop: 18 },
  stat: { flex: 1, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.muted },
  statLabel: { fontSize: 12, color: colors.subtle },
  statValue: { fontSize: 22, fontWeight: "700", marginTop: 4, color: colors.text },
  statUnit: { fontSize: 14, fontWeight: "500", color: colors.notice },
  grid: { marginTop: 22 },
  panel: { marginTop: 14, paddingTop: 16, borderTopWidth: 1, borderTopColor: "#EFEFEE" },
});
