import { shortDay } from "./day";
import { diaryDay } from "./day";
import type { Diary } from "./types";

/** 제목이 없으면 대화의 시작 단어, 그것도 없으면 날짜. 모두 사용자가 쓴 말이다. */
export function diaryTitle(d: Pick<Diary, "title" | "seed_word" | "day" | "created_at">): string {
  return d.title ?? (d.seed_word ? d.seed_word : `${shortDay(diaryDay(d))}의 일기`);
}

/** 날짜별로 묶기 */
export function byDay(diaries: Diary[]): Map<string, Diary[]> {
  const map = new Map<string, Diary[]>();
  for (const d of diaries) {
    const k = diaryDay(d);
    map.set(k, [...(map.get(k) ?? []), d]);
  }
  return map;
}

export function matches(d: Diary, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [d.title, d.content, d.seed_word, d.place].some((v) => v?.toLowerCase().includes(needle));
}
