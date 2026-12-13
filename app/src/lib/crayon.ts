import type { Drawing, DrawingStroke } from "./types";

/** 그림 캔버스의 기준 크기. 화면 폭이 달라도 이 좌표계로 저장한다 */
export const CANVAS = { w: 342, h: 280 } as const;

/** 크레파스 8색. 따뜻한 톤에 맞춰 채도를 조금 낮췄다 */
export const CRAYONS = [
  { hex: "#D9625B", label: "빨강" },
  { hex: "#E8944A", label: "주황" },
  { hex: "#E9C14F", label: "노랑" },
  { hex: "#6B9F6B", label: "초록" },
  { hex: "#5B8BC9", label: "파랑" },
  { hex: "#9374C2", label: "보라" },
  { hex: "#8B6247", label: "갈색" },
  { hex: "#3A342E", label: "검정" },
] as const;

export const SIZES = [
  { width: 4, label: "가늘게" },
  { width: 8, label: "보통" },
  { width: 15, label: "굵게" },
] as const;

export const emptyDrawing = (): Drawing => ({ v: 1, w: CANVAS.w, h: CANVAS.h, strokes: [] });

/** 서버 한도(좌표 40,000개)보다 넉넉히 아래에서 막는다 */
export const MAX_NUMBERS = 36_000;
export const countNumbers = (d: Drawing) => d.strokes.reduce((n, s) => n + s.p.length, 0);

/** 가까운 점은 버려서 획 크기를 줄인다 */
export function addPoint(stroke: DrawingStroke, x: number, y: number, minGap = 1.5): DrawingStroke {
  const n = stroke.p.length;
  if (n >= 2) {
    const dx = x - (stroke.p[n - 2] ?? 0);
    const dy = y - (stroke.p[n - 1] ?? 0);
    if (dx * dx + dy * dy < minGap * minGap) return stroke;
  }
  return { ...stroke, p: [...stroke.p, Math.round(x * 10) / 10, Math.round(y * 10) / 10] };
}

export function pointsAttr(p: number[], dx = 0, dy = 0): string {
  const out: string[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push(`${(p[i] ?? 0) + dx},${(p[i + 1] ?? 0) + dy}`);
  return out.join(" ");
}
