import { Pressable, StyleSheet } from "react-native";
import { colors } from "@/lib/theme";
import { Icon, type IconName } from "./Icon";

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** soft: 회색 원, glass: 사진 위 반투명 원, plain: 배경 없음, dark: 먹색 원 */
  tone?: "soft" | "glass" | "plain" | "dark";
  size?: number;
  filled?: boolean;
  pressed?: boolean;
  disabled?: boolean;
};

export function IconButton({ icon, label, onPress, tone = "soft", size = 44, filled, pressed: on, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={on === undefined ? { disabled } : { selected: on, disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        styles[tone],
        pressed && styles.pressed,
        disabled && styles.off,
      ]}
    >
      <Icon name={icon} size={size <= 36 ? 18 : 20} color={tone === "dark" ? colors.onAccent : colors.text} filled={filled} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  soft: { backgroundColor: colors.muted },
  glass: { backgroundColor: "rgba(255,255,255,0.9)" },
  plain: { backgroundColor: "transparent" },
  dark: { backgroundColor: colors.accent },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.35 },
});
