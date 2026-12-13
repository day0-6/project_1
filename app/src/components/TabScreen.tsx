import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { copy } from "@/lib/copy";
import { colors } from "@/lib/theme";
import { Icon, type IconName } from "./Icon";

export type Tab = "home" | "oneline" | "calendar";

const TABS: { key: Tab; label: string; icon: IconName; path: "/" | "/oneline" | "/calendar" }[] = [
  { key: "home", label: copy.tabHome, icon: "home", path: "/" },
  { key: "oneline", label: copy.tabOneLine, icon: "chat", path: "/oneline" },
  { key: "calendar", label: copy.tabCalendar, icon: "calendar", path: "/calendar" },
];

export const TAB_BAR_HEIGHT = 58;

/** 홈·한마디·캘린더 공통 틀: 아래 탭, 오른쪽 아래 새 일기 버튼 */
export function TabScreen({ tab, children, fab = true }: { tab: Tab; children: ReactNode; fab?: boolean }) {
  const insets = useSafeAreaInsets();
  const bottom = TAB_BAR_HEIGHT + insets.bottom;
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.inner}>
        <View style={[styles.content, { paddingBottom: bottom }]}>{children}</View>
        {fab ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.newDiary}
            onPress={() => router.push("/write")}
            style={({ pressed }) => [styles.fab, { bottom: bottom + 20 }, pressed && styles.pressed]}
          >
            <Icon name="plus" color={colors.onAccent} strokeWidth={2.2} />
          </Pressable>
        ) : null}
        <View accessibilityRole="tablist" style={[styles.bar, { height: bottom, paddingBottom: insets.bottom }]}>
          {TABS.map((t) => {
            const on = t.key === tab;
            return (
              <Pressable
                key={t.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t.label}
                onPress={() => (on ? undefined : router.replace(t.path))}
                style={styles.tab}
              >
                <Icon name={t.icon} color={on ? colors.text : colors.subtle} />
                <Text style={[styles.tabLabel, on && styles.tabOn]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { flex: 1 },
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? { boxShadow: "0 6px 20px rgba(0,0,0,0.18)" }
      : { shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 }),
  },
  pressed: { opacity: 0.8 },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingHorizontal: 28,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderTopWidth: 1,
    borderTopColor: "#EFEFEE",
  },
  tab: { width: 72, height: 48, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLabel: { fontSize: 10, fontWeight: "500", color: colors.subtle },
  tabOn: { fontWeight: "600", color: colors.text },
});
