import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "@/lib/copy";
import { dm } from "@/lib/dm";
import { Icon } from "../Icon";

/** 대화 화면 위: 뒤로, 먹색 동그라미, 제목, '마치기' */
export function DmHeader({ onEnd, endDisabled }: { onEnd?: () => void; endDisabled?: boolean }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace("/oneline"));
  return (
    <View style={styles.bar}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={copy.back} style={styles.back}>
        <Icon name="back" size={20} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.avatar}>
        <Icon name="chat" size={16} color="#FFFFFF" />
      </View>
      <View style={styles.names}>
        <Text style={styles.name}>{copy.chatTitle}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {copy.chatSubtitle}
        </Text>
      </View>
      {onEnd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: endDisabled }}
          disabled={endDisabled}
          onPress={onEnd}
          style={({ pressed }) => [styles.end, endDisabled && styles.off, pressed && styles.pressed]}
        >
          <Text style={styles.endText}>{copy.chatEnd}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: "#F0F0EF" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: dm.avatar, alignItems: "center", justifyContent: "center" },
  names: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: "600", color: dm.aiText },
  sub: { fontSize: 11, color: dm.meta },
  end: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: dm.userBubble, justifyContent: "center", marginRight: 8 },
  endText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
});
