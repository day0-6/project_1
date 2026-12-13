import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, font, radius, space } from "@/lib/theme";
import type { Drawing } from "@/lib/types";
import { CrayonDrawing } from "./CrayonDrawing";

type Props = { title: string; body?: string | null; meta?: string; drawing?: Drawing | null; onPress: () => void };

export function Card({ title, body, meta, drawing, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      {drawing ? (
        <View style={styles.drawing}>
          <CrayonDrawing drawing={drawing} />
        </View>
      ) : null}
      {body ? <Text style={styles.body} numberOfLines={2}>{body}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.muted, borderRadius: radius.card, padding: space.md, gap: space.xs },
  pressed: { opacity: 0.75 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.sm },
  title: { fontSize: font.body + 1, fontWeight: "700", color: colors.text, flexShrink: 1 },
  meta: { fontSize: font.small - 1, color: colors.subtle },
  drawing: { width: "100%", aspectRatio: 342 / 280, borderRadius: radius.md - 4, backgroundColor: colors.background, overflow: "hidden", marginVertical: space.xs },
  body: { fontSize: font.small, color: colors.subtle, lineHeight: 20 },
});
