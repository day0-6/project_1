import cors from "cors";
import { existsSync } from "node:fs";
import path from "node:path";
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
  /** 앱 웹 빌드(app/dist) 폴더. 주면 같은 주소에서 앱 화면도 준다 (모바일에서 링크 하나로 쓰기) */
  webDir?: string;
};

export function createApp({ authenticate, questioner, drafter = new MockDrafter(), corsOrigins = [], webDir }: AppDeps): Express {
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

  if (webDir && existsSync(path.join(webDir, "index.html"))) {
    const index = path.resolve(webDir, "index.html");
    app.use(express.static(webDir, { index: false, maxAge: "1h" }));
    // 브라우저가 화면 주소(/diaries/abc 등)를 직접 열면 앱을 준다. API 호출은 토큰을 달고 오므로 그대로 아래로 간다
    app.use((req, res, next) => {
      const isPage = req.method === "GET" && !req.headers.authorization && (req.headers.accept ?? "").includes("text/html");
      if (isPage) res.sendFile(index);
      else next();
    });
  }

  app.use(requireAuth(authenticate));
  app.use("/sessions", sessionsRouter(questioner, drafter));
  app.use("/diaries", diariesRouter());

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "찾을 수 없어요." } });
  });
  app.use(errorHandler);
  return app;
}
