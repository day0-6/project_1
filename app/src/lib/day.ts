/** 날짜 도우미. 경과 일수("N일 전")나 연속 일수는 만들지 않는다 (원칙 4). */
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/** 기기 시간대 기준 YYYY-MM-DD */
export function toDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toDay(new Date());
}

/** "2026-12-02" → 로컬 자정 Date */
export function fromDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** 일기의 날짜: 사용자가 고른 날, 없으면 쓴 날 */
export function diaryDay(diary: { day: string | null; created_at: string }): string {
  return diary.day ?? toDay(new Date(diary.created_at));
}

export function weekday(day: string): string {
  return WEEKDAYS[fromDay(day).getDay()] ?? "";
}

/** "12월 2일" */
export function shortDay(day: string): string {
  const d = fromDay(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** "12월 2일 수요일" */
export function dayWithWeekday(day: string): string {
  return `${shortDay(day)} ${weekday(day)}요일`;
}

/** "2026년 12월 2일 수요일" */
export function longDay(day: string): string {
  return `${fromDay(day).getFullYear()}년 ${dayWithWeekday(day)}`;
}

/** "오전 8:14" */
export function clock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const h = d.getHours();
  return `${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}:${pad(d.getMinutes())}`;
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export type Cell = { day: string; n: number } | null;

/** 달력 칸: 첫 주 앞은 null로 채운다. month는 1~12 */
export function monthCells(year: number, month: number): Cell[] {
  const first = new Date(year, month - 1, 1).getDay();
  const len = new Date(year, month, 0).getDate();
  const cells: Cell[] = Array.from({ length: first }, () => null);
  for (let n = 1; n <= len; n++) cells.push({ day: `${year}-${pad(month)}-${pad(n)}`, n });
  return cells;
}

/** day가 든 주(일~토) 7칸 */
export function weekCells(day: string): Cell[] {
  const base = fromDay(day);
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() - base.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { day: toDay(d), n: d.getDate() };
  });
}

/** 연속 기록 일수: 오늘(오늘 아직 안 썼으면 어제)부터 거꾸로 기록이 이어진 날 수 */
export function streak(days: Set<string>, todayDay: string): number {
  const d = fromDay(todayDay);
  if (!days.has(todayDay)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(toDay(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
