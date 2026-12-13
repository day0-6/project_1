/** 모노크롬: 흰 바탕, 먹색 글씨, 회색 면. 경고색(빨강)은 쓰지 않는다. */
export const colors = {
  background: "#FFFFFF",
  surface: "#FFFFFF",
  text: "#111111",
  body: "#222222",
  subtle: "#6B6B6B",
  faint: "#C4C4C2",
  border: "#EAEAEA",
  line: "#F0F0EF",
  muted: "#F4F4F3",
  placeholder: "#8C8C8C",
  dashed: "#D6D6D4",
  paper: "#FAFAF9",
  accent: "#111111",
  accentSoft: "#F4F4F3",
  onAccent: "#FFFFFF",
  aiBubble: "#F4F4F3",
  userBubble: "#111111",
  notice: "#444444",
  noticeSoft: "#F4F4F3",
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;

export const font = {
  title: 34,
  heading: 26,
  question: 24,
  body: 17,
  small: 14,
  caption: 12,
} as const;

export const radius = { md: 14, card: 16, lg: 20, pill: 999 } as const;
