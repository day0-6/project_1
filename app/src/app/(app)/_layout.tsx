import { Stack } from "expo-router";
import { colors } from "@/lib/theme";

/** 모든 화면이 자기 머리줄을 그린다. 탭(홈·한마디·캘린더)끼리는 애니메이션 없이 바꾼다. */
export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" options={{ animation: "none" }} />
      <Stack.Screen name="oneline" options={{ animation: "none" }} />
      <Stack.Screen name="calendar" options={{ animation: "none" }} />
      <Stack.Screen name="write" options={{ animation: "slide_from_bottom" }} />
    </Stack>
  );
}
