import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import { colors, font, radius, space } from "@/lib/theme";

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.placeholder} style={[styles.input, style]} {...props} />;
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.muted,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: font.body,
    color: colors.text,
    outlineWidth: 0,
  },
});
