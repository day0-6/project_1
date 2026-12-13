import cors from "cors";
import express, { type Express } from "express";
import { MockDrafter, type Drafter } from "./ai/diaryDraft.js";
import type { Questioner } from "./ai/types.js";
import { errorHandler } from "./lib/http.js";
import { requireAuth } from "./middleware/auth.js";
import type { Authenticator } from "./repo/types.js";
import { diariesRouter } from "./routes/diaries.js";
import { sessionsRouter } from "./routes/sessions.js";

export type AppDeps = {
  authenticate: Authenticator;
  questioner: Questioner;
  /** 생략하면 대체 초안만 쓴다 */
  drafter?: Drafter;
  corsOrigins?: string[];
};

export function createApp({ authenticate, questioner, drafter = new MockDrafter(), corsOrigins = [] }: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");
  if (corsOrigins.length > 0) app.use(cors({ origin: corsOrigins }));
  // 그림일기 그림(획 좌표)은 일기 글보다 커서 이 경로만 한도를 넓힌다. 먼저 파싱되면 아래 64kb 파서는 건너뛴다
  app.put("/diaries/:id/drawing", express.json({ limit: "600kb" }));
  app.put("/diaries/:id/photo", express.json({ limit: "800kb" }));
  app.post("/diaries", express.json({ limit: "1400kb" }));
  app.use(express.json({ limit: "64kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use(requireAuth(authenticate));
  app.use("/sessions", sessionsRouter(questioner, drafter));
  app.use("/diaries", diariesRouter());

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "찾을 수 없어요." } });
  });
  app.use(errorHandler);
  return app;
}
