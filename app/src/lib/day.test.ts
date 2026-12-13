import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths, clock, diaryDay, longDay, monthCells, weekCells } from "./day.ts";

test("12월 2026은 화요일에 시작하고 31칸", () => {
  const cells = monthCells(2026, 12);
  assert.equal(cells.filter((c) => c === null).length, 2);
  assert.equal(cells.filter(Boolean).length, 31);
  assert.equal(longDay("2026-12-02"), "2026년 12월 2일 수요일");
});

test("주 보기는 일요일부터 7칸, 달을 넘어간다", () => {
  const w = weekCells("2026-12-03");
  assert.deepEqual(w.map((c) => c?.day), ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
});

test("달 이동과 시각, 일기 날짜", () => {
  assert.deepEqual(addMonths(2026, 1, -1), { year: 2025, month: 12 });
  assert.match(clock(new Date(2026, 11, 2, 8, 14).toISOString()), /^오전 8:14$/);
  assert.equal(diaryDay({ day: "2026-11-30", created_at: "2026-12-02T00:00:00Z" }), "2026-11-30");
});

test("연속 기록: 오늘 안 썼으면 어제부터 센다, 하루 비면 끊긴다", async () => {
  const { streak } = await import("./day.ts");
  const days = new Set(["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-09"]);
  assert.equal(streak(days, "2026-12-13"), 3);
  assert.equal(streak(days, "2026-12-14"), 3);
  assert.equal(streak(days, "2026-12-15"), 0);
});
