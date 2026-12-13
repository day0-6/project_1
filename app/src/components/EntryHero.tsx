import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/lib/theme";
import { IconButton } from "./IconButton";

export type MenuItem = { label: string; onPress: () => void };

/** 일기·그림일기 보기 공통: 위에 떠 있는 둥근 버튼들과 더보기 메뉴 */
export function FloatingBar({ right, menu }: { right?: ReactNode; menu?: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <SafeAreaView edges={["top"]} style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bar} pointerEvents="box-none">
        <IconButton icon="back" label="뒤로" tone="glass" onPress={back} />
        <View style={styles.right}>
          {right}
          {menu ? <IconButton icon="more" label="더보기" tone="glass" pressed={open} onPress={() => setOpen(!open)} /> : null}
        </View>
      </View>
      {open && menu ? (
        <View accessibilityRole="menu" style={styles.menu}>
          {menu.map((m) => (
            <Pressable
              key={m.label}
              accessibilityRole="menuitem"
              onPress={() => {
                setOpen(false);
                m.onPress();
              }}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <Text style={styles.itemText}>{m.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 0, right: 0 },
  bar: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, paddingHorizontal: 16 },
  right: { flexDirection: "row", gap: 8 },
  menu: {
    alignSelf: "flex-end",
    marginTop: 8,
    marginRight: 16,
    minWidth: 180,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  item: { minHeight: 44, paddingHorizontal: 16, justifyContent: "center" },
  pressed: { backgroundColor: colors.muted },
  itemText: { fontSize: 15, color: colors.text },
});
