import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Loading } from "@/components/Centered";
import { DayPanel } from "@/components/DayPanel";
import { FeedCard } from "@/components/FeedCard";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { MonthGrid } from "@/components/MonthGrid";
import { Notice } from "@/components/Notice";
import { TabScreen } from "@/components/TabScreen";
import { TextLink } from "@/components/TextLink";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { dayWithWeekday, fromDay, monthCells, shortDay, today as todayOf, toDay, weekCells } from "@/lib/day";
import { byDay, matches } from "@/lib/diary";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { useRemote } from "@/lib/useRemote";
import { welcome } from "@/lib/welcome";

/** 홈: 오늘 쓰기, 최근 한마디, 달력, 최근 기록 */
export default function HomeScreen() {
  const fetcher = useCallback(async () => {
    const [{ diaries }, { sessions }] = await Promise.all([api.listDiaries(), api.listSessions()]);
    return { diaries, latest: sessions[0] ?? null };
  }, []);
  const { state, reload } = useRemote(fetcher);
  const today = todayOf();
  const [selected, setSelected] = useState(today);
  const [expanded, setExpanded] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [signedUp, setSignedUp] = useState(welcome.get);
  // 가입 안내는 홈을 떠나면 사라진다
  useFocusEffect(
    useCallback(
      () => () => {
        welcome.set(false);
        setSignedUp(false);
      },
      [],
    ),
  );

  const diaries = useMemo(() => (state.status === "ready" ? state.data.diaries : []), [state]);
  const days = useMemo(() => byDay(diaries), [diaries]);
  const marked = useMemo(() => new Set(days.keys()), [days]);
  const feed = useMemo(() => diaries.filter((d) => (!onlyFavorites || d.favorite) && matches(d, query)), [diaries, query, onlyFavorites]);
  const columns = [feed.filter((_, i) => i % 2 === 0), feed.filter((_, i) => i % 2 === 1)];
  const sel = fromDay(selected);
  const month = `${sel.getFullYear()}-${String(sel.getMonth() + 1).padStart(2, "0")}`;
  const emptyMessage = query ? copy.searchEmpty : onlyFavorites ? copy.favoritesEmpty : copy.recentEmpty;
  const latest = state.status === "ready" ? state.data.latest : null;

  return (
    <TabScreen tab="home">
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.headTexts}>
            <Text style={styles.date}>{dayWithWeekday(today)}</Text>
            <Text accessibilityRole="header" style={styles.h1}>
              {copy.homeTitle}
            </Text>
          </View>
          <View style={styles.headButtons}>
            <IconButton icon="heart" label={copy.favoritesOnly} filled={onlyFavorites} pressed={onlyFavorites} onPress={() => setOnlyFavorites(!onlyFavorites)} />
            <IconButton icon={searching ? "close" : "search"} label={copy.search} pressed={searching} onPress={() => { setSearching(!searching); setQuery(""); }} />
          </View>
        </View>
        {signedUp ? <Notice message={copy.signedUp} /> : null}
        {searching ? (
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.subtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder={copy.searchPlaceholder}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={copy.search}
              style={styles.searchInput}
            />
          </View>
        ) : null}

        {/* 즐겨찾기만 볼 때는 고른 일기가 바로 보이도록 나머지를 접는다 */}
        {onlyFavorites ? null : (
          <>
            <Pressable accessibilityRole="button" onPress={() => router.push("/write")} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
              <View style={styles.heroTexts}>
                <Text style={styles.heroSmall}>{copy.todayRecord}</Text>
                <Text style={styles.heroBig}>{copy.todayQuestion}</Text>
              </View>
              <Icon name="plus" color={colors.onAccent} />
            </Pressable>

            <Pressable accessibilityRole="button" onPress={() => router.replace("/oneline")} style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
              <View style={styles.lineIcon}>
                <Icon name="lines" size={18} />
              </View>
              <View style={styles.lineTexts}>
                <Text style={styles.lineSmall}>
                  {copy.tabOneLine} · {latest ? shortDay(toDay(new Date(latest.created_at))) : "오늘"}
                </Text>
                <Text style={styles.lineBig} numberOfLines={1}>
                  {latest ? latest.seed_word : copy.oneLineEmpty}
                </Text>
              </View>
              <Icon name="chevronRight" size={16} color={colors.subtle} strokeWidth={2.2} />
            </Pressable>

            <View accessibilityLabel={copy.tabCalendar} style={styles.calendar}>
              <View style={styles.calHead}>
                <Text style={styles.calTitle}>
                  {sel.getFullYear()}년 {sel.getMonth() + 1}월
                </Text>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.toggle}>
                  <Text style={styles.toggleText}>{expanded ? copy.weekView : copy.monthView}</Text>
                  <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}>
                    <Icon name="chevronDown" size={14} color="#333333" strokeWidth={2.4} />
                  </View>
                </Pressable>
              </View>
              <View style={styles.grid}>
                <MonthGrid
                  cells={expanded ? monthCells(sel.getFullYear(), sel.getMonth() + 1) : weekCells(selected)}
                  selected={selected}
                  today={today}
                  marked={marked}
                  month={expanded ? undefined : month}
                  onPick={setSelected}
                />
              </View>
              <View style={styles.calFoot}>
                <DayPanel day={selected} today={today} diaries={days.get(selected) ?? []} />
              </View>
            </View>
          </>
        )}

        <Text accessibilityRole="header" style={[styles.h2, onlyFavorites && styles.h2Top]}>
          {onlyFavorites ? copy.favoritesTitle : copy.recent}
        </Text>
        {state.status === "loading" ? <Loading /> : null}
        {state.status === "failed" ? <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={reload} /> : null}
        {state.status === "ready" && feed.length === 0 ? <Text style={styles.empty}>{emptyMessage}</Text> : null}
        <View style={styles.columns}>
          {columns.map((col, c) => (
            <View key={c} style={styles.column}>
              {col.map((d, i) => (
                <FeedCard key={d.id} diary={d} index={i * 2 + c} />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.footer}>
          <TextLink label={copy.archiveTitle} onPress={() => router.push("/archive")} />
          <TextLink label={copy.signOut} onPress={() => void supabase.auth.signOut()} />
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 100 },
  header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 4 },
  headTexts: { gap: 4 },
  headButtons: { flexDirection: "row", gap: 8 },
  date: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  h1: { fontSize: 34, fontWeight: "700", letterSpacing: -1, color: colors.text },
  search: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, height: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.muted },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, color: colors.text, outlineWidth: 0 },
  hero: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 12, paddingVertical: 18, paddingHorizontal: 20, borderRadius: 20, backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
  heroTexts: { gap: 4, flexShrink: 1 },
  heroSmall: { fontSize: 12, color: "#BDBDBD" },
  heroBig: { fontSize: 17, fontWeight: "600", color: colors.onAccent },
  line: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 22, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  lineIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" },
  lineTexts: { flex: 1, minWidth: 0, gap: 3 },
  lineSmall: { fontSize: 12, fontWeight: "500", color: colors.subtle },
  lineBig: { fontSize: 15, fontWeight: "600", color: colors.text },
  calendar: { marginBottom: 22, paddingTop: 16, paddingHorizontal: 12, paddingBottom: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  calHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  calTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  toggle: { flexDirection: "row", alignItems: "center", gap: 4, height: 32, paddingLeft: 12, paddingRight: 10, borderRadius: 16, backgroundColor: colors.muted },
  toggleText: { fontSize: 12, fontWeight: "600", color: "#333333" },
  grid: { marginTop: 12 },
  calFoot: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  h2: { marginHorizontal: 4, marginBottom: 12, fontSize: 17, fontWeight: "700", color: colors.text },
  h2Top: { marginTop: 24 },
  empty: { marginHorizontal: 4, marginBottom: 16, fontSize: 14, color: colors.subtle },
  columns: { flexDirection: "row", gap: 10 },
  column: { flex: 1, minWidth: 0 },
  footer: { flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 8 },
});
