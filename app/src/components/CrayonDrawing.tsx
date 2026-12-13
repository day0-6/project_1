import { memo } from "react";
import { Platform } from "react-native";
import Svg, { Circle, G, Polyline } from "react-native-svg";
import { pointsAttr } from "@/lib/crayon";
import type { Drawing, DrawingStroke } from "@/lib/types";

/**
 * 크레파스 느낌으로 획을 그린다: 반투명한 바탕 선 위에 짧게 끊긴 선 두 겹을 살짝 비켜 겹쳐 결을 낸다.
 * 저장된 그림과 그리는 중인 캔버스가 같은 컴포넌트를 쓴다.
 */
export const CrayonStroke = memo(function CrayonStroke({ stroke }: { stroke: DrawingStroke }) {
  const { c, s, p } = stroke;
  if (p.length === 2) {
    return (
      <G>
        <Circle cx={p[0]} cy={p[1]} r={s / 2} fill={c} opacity={0.6} />
        <Circle cx={(p[0] ?? 0) + 0.6} cy={(p[1] ?? 0) - 0.4} r={s / 2.6} fill={c} opacity={0.5} />
      </G>
    );
  }
  const common = { fill: "none", stroke: c, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <G>
      <Polyline {...common} points={pointsAttr(p)} strokeWidth={s} opacity={0.5} />
      <Polyline {...common} points={pointsAttr(p, 0.7, 0.5)} strokeWidth={s * 0.8} strokeDasharray="0.8 1.9" opacity={0.65} />
      <Polyline {...common} points={pointsAttr(p, -0.6, -0.4)} strokeWidth={s * 0.55} strokeDasharray="1.3 2.7" opacity={0.55} />
    </G>
  );
});

type Props = { drawing: Drawing; live?: Drawing["strokes"][number] | null; accessibilityLabel?: string };

/** 부모 크기에 맞춰 늘어난다 (비율은 drawing.w × drawing.h) */
export function CrayonDrawing({ drawing, live, accessibilityLabel }: Props) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${drawing.w} ${drawing.h}`}
      {...(accessibilityLabel ? labelProps(accessibilityLabel) : {})}
    >
      {drawing.strokes.map((s, i) => (
        <CrayonStroke key={i} stroke={s} />
      ))}
      {live ? <CrayonStroke stroke={live} /> : null}
    </Svg>
  );
}

/** 웹 svg에는 accessible 속성이 없어 aria로, 앱에서는 RN 접근성 속성으로 이름을 붙인다 */
function labelProps(label: string): Record<string, unknown> {
  return Platform.OS === "web" ? { role: "img", "aria-label": label } : { accessible: true, accessibilityLabel: label };
}
