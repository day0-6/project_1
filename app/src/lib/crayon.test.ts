import assert from "node:assert/strict";
import { test } from "node:test";
import { addPoint, countNumbers, emptyDrawing, pointsAttr } from "./crayon.ts";

test("가까운 점은 버리고 먼 점만 남긴다", () => {
  let s = { c: "#3A342E", s: 8, p: [10, 10] };
  s = addPoint(s, 10.5, 10.5);
  assert.deepEqual(s.p, [10, 10]);
  s = addPoint(s, 20.04, 30);
  assert.deepEqual(s.p, [10, 10, 20, 30]);
});

test("좌표를 svg points 문자열로 바꾼다", () => {
  assert.equal(pointsAttr([1, 2, 3, 4], 1, -1), "2,1 4,3");
});

test("좌표 수를 센다", () => {
  const d = emptyDrawing();
  d.strokes.push({ c: "#3A342E", s: 8, p: [1, 2, 3, 4] });
  assert.equal(countNumbers(d), 4);
});
