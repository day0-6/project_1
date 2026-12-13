import { useRef, useState } from "react";
import { type GestureResponderEvent, type LayoutChangeEvent, StyleSheet, View } from "react-native";
import { addPoint, CANVAS } from "@/lib/crayon";
import { colors, radius } from "@/lib/theme";
import type { Drawing, DrawingStroke } from "@/lib/types";
import { CrayonDrawing } from "./CrayonDrawing";

type Props = {
  drawing: Drawing;
  color: string;
  width: number;
  /** 손을 뗄 때 완성된 획 하나를 넘긴다 */
  onStroke: (stroke: DrawingStroke) => void;
};

/** 손가락(또는 마우스)으로 그리는 캔버스. 좌표는 CANVAS 기준으로 바꿔 저장한다 */
export function CrayonCanvas({ drawing, color, width, onStroke }: Props) {
  const [live, setLive] = useState<DrawingStroke | null>(null);
  const liveRef = useRef<DrawingStroke | null>(null);
  const scale = useRef(1);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) scale.current = CANVAS.w / w;
  };
  const point = (e: GestureResponderEvent) => {
    const k = scale.current;
    const x = Math.min(CANVAS.w, Math.max(0, e.nativeEvent.locationX * k));
    const y = Math.min(CANVAS.h, Math.max(0, e.nativeEvent.locationY * k));
    return { x, y };
  };
  const set = (s: DrawingStroke | null) => {
    liveRef.current = s;
    setLive(s);
  };

  return (
    <View
      style={styles.box}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const { x, y } = point(e);
        set({ c: color, s: width, p: [Math.round(x * 10) / 10, Math.round(y * 10) / 10] });
      }}
      onResponderMove={(e) => {
        if (!liveRef.current) return;
        const { x, y } = point(e);
        set(addPoint(liveRef.current, x, y));
      }}
      onResponderRelease={() => {
        if (liveRef.current) onStroke(liveRef.current);
        set(null);
      }}
      onResponderTerminate={() => {
        if (liveRef.current) onStroke(liveRef.current);
        set(null);
      }}
      accessibilityLabel="그림 그리는 곳"
    >
      {/* 획을 그리는 동안 SVG가 터치를 가져가지 않게 막는다 */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <CrayonDrawing drawing={drawing} live={live} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: "100%",
    aspectRatio: CANVAS.w / CANVAS.h,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    // 웹에서 드래그가 스크롤·텍스트 선택으로 새지 않게
    userSelect: "none",
    touchAction: "none",
  } as never,
});
