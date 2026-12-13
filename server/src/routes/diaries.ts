import { Router } from "express";
import { z } from "zod";
import { MOODS, WEATHERS, type DiaryPatch, type Drawing, type NewDiary } from "../domain.js";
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

/** 사진: 앱이 줄여서 보낸 jpeg data URI 하나 */
export const MAX_PHOTO_CHARS = 700_000;
const Photo = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, "사진 형식을 확인해 주세요.")
  .max(MAX_PHOTO_CHARS, "사진이 너무 커요.");
const PhotoBody = z.object({ photo: Photo });

const optText = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .nullish()
    .transform((v) => (v ? v : null));
const Content = z.string({ error: "한 줄이라도 남겨 줘." }).trim().min(1, "한 줄이라도 남겨 줘.").max(10000, "일기가 너무 길어요. 조금 줄여 줄래?");
const Details = {
  title: optText(60, "제목은 60자까지 쓸 수 있어요."),
  mood: z.enum(MOODS).nullish(),
  weather: z.enum(WEATHERS).nullish(),
  place: optText(40, "장소는 40자까지 쓸 수 있어요."),
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 확인해 주세요.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "날짜를 확인해 주세요.")
    .nullish(),
};
const NewDiaryBody = z.object({ content: Content, ...Details, drawing: DrawingSchema.nullish(), photo: Photo.nullish() });
const PatchBody = z.object({ content: Content.optional(), ...Details, favorite: z.boolean().optional() });

function checkDrawing(drawing: z.infer<typeof DrawingSchema>): Drawing | null {
  const total = drawing.strokes.reduce((n, s) => n + s.p.length, 0);
  if (total > MAX_DRAWING_NUMBERS) throw new HttpError(400, "drawing_too_large", "그림이 너무 커요. 조금 지우고 다시 저장해 볼까요?");
  if (drawing.strokes.some((s) => s.p.length % 2 !== 0)) throw new HttpError(400, "invalid_body", "입력을 확인해 주세요.");
  return drawing.strokes.length ? round(drawing) : null;
}

/** undefined(안 보냄)는 빼고, null은 지우기로 남긴다 */
function defined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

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

  /** 대화 없이 직접 쓴 일기 */
  r.post("/", async (req, res) => {
    const { repo } = ctx(req);
    const body = parseBody(NewDiaryBody, req);
    const input: NewDiary = { ...(defined(body) as NewDiary), drawing: body.drawing ? checkDrawing(body.drawing) : null };
    res.status(201).json({ diary: await repo.createDiary(input) });
  });

  /** 제목·본문·기분·날씨·장소·날짜·즐겨찾기 고치기 */
  r.patch("/:id", async (req, res) => {
    const { repo } = ctx(req);
    const id = idParam(req);
    const patch = defined(parseBody(PatchBody, req)) as DiaryPatch;
    const diary = Object.keys(patch).length ? await repo.updateDiary(id, patch) : await repo.getDiary(id);
    if (!diary) throw notFound();
    res.json({ diary });
  });

  r.delete("/:id", async (req, res) => {
    const { repo } = ctx(req);
    if (!(await repo.deleteDiary(idParam(req)))) throw notFound();
    res.status(204).end();
  });

  r.get("/:id/photo", async (req, res) => {
    const { repo } = ctx(req);
    const photo = await repo.getPhoto(idParam(req));
    if (photo === undefined) throw notFound();
    res.json({ photo });
  });

  r.put("/:id/photo", async (req, res) => {
    const { repo } = ctx(req);
    const id = idParam(req);
    const { photo } = parseBody(PhotoBody, req);
    const diary = await repo.setPhoto(id, photo);
    if (!diary) throw notFound();
    res.json({ diary });
  });

  r.delete("/:id/photo", async (req, res) => {
    const { repo } = ctx(req);
    const diary = await repo.setPhoto(idParam(req), null);
    if (!diary) throw notFound();
    res.json({ diary });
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
    const diary = await repo.setDrawing(id, checkDrawing(drawing));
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
