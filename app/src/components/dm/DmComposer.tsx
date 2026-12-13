import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { copy } from "@/lib/copy";
import { dm } from "@/lib/dm";
import { handleEnterToSend } from "@/lib/enterToSend";
import { Icon } from "../Icon";

type Props = { value: string; onChange: (t: string) => void; onSend: () => void; disabled: boolean };

/** 회색 알약 입력칸 + 먹색 보내기 버튼. Enter로 보낸다. */
export function DmComposer({ value, onChange, onSend, disabled }: Props) {
  const canSend = value.trim().length > 0 && !disabled;
  return (
    <View style={styles.pill}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={copy.answerPlaceholder}
        placeholderTextColor={dm.meta}
        accessibilityLabel={copy.answerPlaceholder}
        maxLength={2000}
        multiline
        rows={1}
        style={styles.input}
        submitBehavior="submit"
        returnKeyType="send"
        onSubmitEditing={onSend}
        onKeyPress={Platform.OS === "web" ? (e) => handleEnterToSend(e, onSend) : undefined}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.send}
        accessibilityState={{ disabled: !canSend }}
        onPress={onSend}
        disabled={!canSend}
        style={[styles.send, !canSend && styles.off]}
      >
        <Icon name="send" size={18} color="#FFFFFF" strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "flex-end", backgroundColor: dm.aiBubble, borderRadius: 25, paddingLeft: 18, paddingRight: 6, paddingVertical: 6, minHeight: 50 },
  input: { flex: 1, minWidth: 0, maxHeight: 120, fontSize: 15, lineHeight: 21, color: dm.aiText, paddingVertical: 8, outlineWidth: 0, outlineColor: "transparent", backgroundColor: "transparent" },
  send: { width: 38, height: 38, borderRadius: 19, backgroundColor: dm.userBubble, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  off: { opacity: 0.35 },
});
