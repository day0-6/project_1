import { Router } from "express";
import { z } from "zod";
import type { Drawing } from "../domain.js";
import { ctx, HttpError, idParam, notFound, parseBody } from "../lib/http.js";

/** 한 그림에 담을 수 있는 좌표 수 상한 (x,y 한 쌍이 2개) */
export const MAX_DRAWING_NUMBERS = 40_000;

const Coord = z.number().finite().min(-10).max(2010);
const Stroke = z.object({
  c: z.string().regex(/^#[0-9a-fA-F]{6}$/, "색을 확인해 주세요."),
  s: z.number().finite().min(1).max(60),
  p: z.array(Coord).min(2).max(MAX_DRAWING_NUMBERS),
});
const DrawingSchema = z.object({
  v: z.literal(1),
  w: z.number().finite().min(1).max(2000),
  h: z.number().finite().min(1).max(2000),
  strokes: z.array(Stroke).max(500),
});
const DrawingBody = z.object({ drawing: DrawingSchema });

function round(drawing: z.infer<typeof DrawingSchema>): Drawing {
  // 좌표를 소수 첫째 자리까지만 남겨 저장 크기를 줄인다
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    v: 1,
    w: drawing.w,
    h: drawing.h,
    strokes: drawing.strokes.map((s) => ({ c: s.c.toUpperCase(), s: r(s.s), p: s.p.map(r) })),
  };
}

export function diariesRouter(): Router {
  const r = Router();

  r.get("/", async (req, res) => {
    const { repo } = ctx(req);
    res.json({ diaries: await repo.listDiaries() });
  });

  r.get("/:id", async (req, res) => {
    const { repo } = ctx(req);
    const diary = await repo.getDiary(idParam(req));
    if (!diary) throw notFound();
    res.json({ diary });
  });

  /** 그림일기: 일기에 크레파스 그림을 붙이거나 바꾼다 */
  r.put("/:id/drawing", async (req, res) => {
    const { repo } = ctx(req);
    const id = idParam(req);
    const { drawing } = parseBody(DrawingBody, req);
    const total = drawing.strokes.reduce((n, s) => n + s.p.length, 0);
    if (total > MAX_DRAWING_NUMBERS) throw new HttpError(400, "drawing_too_large", "그림이 너무 커요. 조금 지우고 다시 저장해 볼까요?");
    if (drawing.strokes.some((s) => s.p.length % 2 !== 0)) throw new HttpError(400, "invalid_body", "입력을 확인해 주세요.");
    const diary = await repo.setDrawing(id, drawing.strokes.length ? round(drawing) : null);
    if (!diary) throw notFound();
    res.json({ diary });
  });

  r.delete("/:id/drawing", async (req, res) => {
    const { repo } = ctx(req);
    const diary = await repo.setDrawing(idParam(req), null);
    if (!diary) throw notFound();
    res.json({ diary });
  });

  return r;
}
