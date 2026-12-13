import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { Drafter } from "../src/ai/diaryDraft.js";
import { MockQuestioner } from "../src/ai/mock.js";
import type { Questioner } from "../src/ai/types.js";
import { createApp } from "../src/app.js";
import { OPENING_QUESTION } from "../src/domain.js";
import { memoryAuthenticator, MemoryStore } from "../src/repo/memory.js";

const A = { Authorization: "Bearer token-user-a" };
const B = { Authorization: "Bearer token-user-b" };

let store: MemoryStore;
let app: ReturnType<typeof createApp>;

function setup(questioner: Questioner = new MockQuestioner(), drafter?: Drafter) {
  store = new MemoryStore();
  app = createApp({ authenticate: memoryAuthenticator(store), questioner, ...(drafter ? { drafter } : {}) });
}

const suggest = (id: string, auth = A) => request(app).post(`/sessions/${id}/suggestion`).set(auth);

beforeEach(() => setup());

async function startSession(seedWord = "알바") {
  const res = await request(app).post("/sessions").set(A).send({ seedWord });
  expect(res.status).toBe(201);
  return res.body as { session: { id: string }; messages: { role: string; content: string }[]; choices: string[] };
}

describe("인증", () => {
  it("토큰이 없으면 401", async () => {
    const res = await request(app).get("/sessions");
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("다시 로그인해 주세요.");
  });
  it("잘못된 토큰이면 401", async () => {
    expect((await request(app).get("/sessions").set({ Authorization: "Bearer nope" })).status).toBe(401);
  });
  it("health는 인증 없이", async () => {
    expect((await request(app).get("/health")).status).toBe(200);
  });
});

describe("POST /sessions", () => {
  it("세션을 만들고 첫 질문을 준다", async () => {
    const body = await startSession("알바");
    expect(body.messages.map((m) => m.role)).toEqual(["ai", "user", "ai"]);
    expect(body.messages[0]?.content).toBe(OPENING_QUESTION);
    expect(body.messages[1]?.content).toBe("알바");
    expect(body.messages[2]?.content).toContain("알바");
    expect(body.messages[2]?.content.endsWith("?")).toBe(true);
    expect(store.events).toEqual([{ user_id: "user-a", type: "session_started" }]);
  });
  it("빈 단어는 400 + 한국어 안내", async () => {
    const res = await request(app).post("/sessions").set(A).send({ seedWord: "   " });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("단어를 하나 적어 줘.");
  });
});

describe("대화 → 초안 → 완성", () => {
  it("전체 흐름", async () => {
    const { session } = await startSession();
    const answers = ["손님이 엄청 많았어", "사장님이 커피를 사 줬어", "좀 뿌듯했어"];
    let last: request.Response | undefined;
    for (const content of answers) {
      last = await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content });
      expect(last.status).toBe(201);
      expect(last.body.userMessage.content).toBe(content);
      expect(last.body.aiMessage.role).toBe("ai");
      expect(last.body.choices.length).toBeLessThanOrEqual(3);
    }
    expect(last?.body.suggestFinish).toBe(true);

    // 메시지는 보낼 때마다 이미 저장됨
    const stored = store.messages.filter((m) => m.session_id === session.id && m.role === "user");
    expect(stored.map((m) => m.content)).toEqual(["알바", ...answers]);

    // 같은 질문을 반복하지 않음
    const questions = store.messages.filter((m) => m.role === "ai").map((m) => m.content);
    expect(new Set(questions).size).toBe(questions.length);

    const draft = await suggest(session.id);
    expect(draft.status).toBe(200);
    expect(draft.body).toEqual({ seedWord: "알바", draft: { content: answers.join("\n"), source: "fallback", title: "알바" } });

    const done = await request(app).post(`/sessions/${session.id}/complete`).set(A).send({ content: "오늘 알바는 바빴지만 뿌듯했다." });
    expect(done.status).toBe(201);
    expect(done.body.diary.seed_word).toBe("알바");

    const again = await request(app).post(`/sessions/${session.id}/complete`).set(A).send({ content: "x" });
    expect(again.status).toBe(409);
    expect((await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "x" })).status).toBe(409);

    const list = await request(app).get("/diaries").set(A);
    expect(list.body.diaries).toHaveLength(1);
    const detail = await request(app).get(`/diaries/${done.body.diary.id}`).set(A);
    expect(detail.body.diary.content).toBe("오늘 알바는 바빴지만 뿌듯했다.");
    expect(store.events).toEqual([
      { user_id: "user-a", type: "session_started" },
      { user_id: "user-a", type: "draft_generated", source: "fallback" },
      { user_id: "user-a", type: "diary_completed" },
    ]);
  });

  it("답변이 없으면 초안은 시작 단어 (빈 화면 금지)", async () => {
    const { session } = await startSession("비");
    const draft = await suggest(session.id);
    expect(draft.body.draft).toEqual({ content: "비", source: "fallback", title: "비" });
  });
});

describe("그만하자는 답", () => {
  it("질문하지 않고 stop을 돌려주고, 초안에는 넣지 않는다", async () => {
    let asked = 0;
    const mock = new MockQuestioner();
    setup({ nextQuestion: (input) => (asked++, mock.nextQuestion(input)) });
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "손님이 많았어" });
    const before = asked;
    const res = await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "이제 그만해" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ aiMessage: null, choices: [], suggestFinish: true, stop: true });
    expect(res.body.userMessage.content).toBe("이제 그만해");
    expect(asked).toBe(before);
    expect((await suggest(session.id)).body.draft.content).toBe("손님이 많았어");
  });
  it("평소 답에는 stop: false", async () => {
    const { session } = await startSession();
    const res = await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "그만두고 싶었어" });
    expect(res.body.stop).toBe(false);
    expect(res.body.aiMessage.role).toBe("ai");
  });
});

describe("POST /sessions/:id/suggestion", () => {
  const aiDrafter = (content: string): Drafter & { calls: number } => {
    const d = { calls: 0, draft: async () => (d.calls++, { content, source: "ai" as const, title: "손님 많은 알바" }) };
    return d;
  };

  it("AI 초안을 messages에 suggestion으로 저장하고 source를 이벤트에 남긴다", async () => {
    const drafter = aiDrafter("손님이 엄청 많았다.");
    setup(new MockQuestioner(), drafter);
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "손님이 엄청 많았어" });
    const res = await suggest(session.id);
    expect(res.status).toBe(200);
    expect(res.body.draft).toEqual({ content: "손님이 엄청 많았다.", source: "ai", title: "손님 많은 알바" });
    expect(store.suggestions).toMatchObject([{ session_id: session.id, source: "ai" }]);
    expect(store.events.at(-1)).toEqual({ user_id: "user-a", type: "draft_generated", source: "ai" });
  });

  it("초안은 대화 기록·보관함·다음 질문에 섞이지 않는다", async () => {
    setup(new MockQuestioner(), aiDrafter("손님이 많았다."));
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "손님이 많았어" });
    await suggest(session.id);
    const detail = await request(app).get(`/sessions/${session.id}`).set(A);
    expect(detail.body.messages.map((m: { content: string }) => m.content)).not.toContain("손님이 많았다.");
    const archive = await request(app).get("/sessions?status=in_progress").set(A);
    expect(archive.body.sessions[0]).toMatchObject({ answer_count: 1, last_answer: "손님이 많았어" });
  });

  it("마지막 답 이후 다시 열면 저장된 초안을 쓰고, 답을 더 하면 새로 만든다", async () => {
    const drafter = aiDrafter("손님이 많았다.");
    setup(new MockQuestioner(), drafter);
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "손님이 많았어" });
    await suggest(session.id);
    const again = await suggest(session.id);
    expect(drafter.calls).toBe(1);
    expect(again.body.draft).toEqual({ content: "손님이 많았다.", source: "ai", title: "손님 많은 알바" });
    expect(store.events.filter((e) => e.type === "draft_generated")).toHaveLength(1);

    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "커피를 마셨어" });
    await suggest(session.id);
    expect(drafter.calls).toBe(2);
  });

  it("초안 저장이 실패해도 200과 초안", async () => {
    setup(new MockQuestioner(), aiDrafter("손님이 많았다."));
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "손님이 많았어" });
    store.suggestions.push = () => {
      throw new Error("db down");
    };
    const res = await suggest(session.id);
    expect(res.status).toBe(200);
    expect(res.body.draft.source).toBe("ai");
  });

  it("완성한 세션은 409", async () => {
    const { session } = await startSession();
    await request(app).post(`/sessions/${session.id}/complete`).set(A).send({ content: "끝" });
    expect((await suggest(session.id)).status).toBe(409);
  });
});

describe("보관함 / 이어 하기", () => {
  it("진행 중 세션만 보관함에 보이고, 이어 하면 이벤트가 남는다", async () => {
    const s1 = await startSession("알바");
    await request(app).post(`/sessions/${s1.session.id}/messages`).set(A).send({ content: "손님이 많았어" });
    const s2 = await startSession("산책");
    await request(app).post(`/sessions/${s2.session.id}/complete`).set(A).send({ content: "산책했다" });

    const archive = await request(app).get("/sessions?status=in_progress").set(A);
    expect(archive.body.sessions).toHaveLength(1);
    expect(archive.body.sessions[0]).toMatchObject({ seed_word: "알바", answer_count: 1, last_answer: "손님이 많았어" });

    const resumed = await request(app).post(`/sessions/${s1.session.id}/resume`).set(A);
    expect(resumed.status).toBe(200);
    expect(resumed.body.messages.at(-1).role).toBe("ai");
    expect(store.events.filter((e) => e.type === "session_resumed")).toHaveLength(1);
  });

  it("마지막이 사용자 답이면 이어 할 때 질문을 새로 붙인다", async () => {
    const { session } = await startSession();
    store.messages.push({ id: "x", session_id: session.id, role: "user", content: "질문 저장 전에 끊김", created_at: store.now() });
    const resumed = await request(app).post(`/sessions/${session.id}/resume`).set(A);
    expect(resumed.body.messages.at(-1).role).toBe("ai");
  });

  it("잘못된 status 쿼리는 400", async () => {
    expect((await request(app).get("/sessions?status=deleted").set(A)).status).toBe(400);
  });
});

describe("소유권", () => {
  it("다른 사용자의 세션/일기는 404", async () => {
    const { session } = await startSession();
    expect((await request(app).get(`/sessions/${session.id}`).set(B)).status).toBe(404);
    expect((await request(app).post(`/sessions/${session.id}/messages`).set(B).send({ content: "hi" })).status).toBe(404);
    expect((await suggest(session.id, B)).status).toBe(404);
    expect((await request(app).post(`/sessions/${session.id}/complete`).set(B).send({ content: "hi" })).status).toBe(404);
    expect((await request(app).get("/sessions").set(B)).body.sessions).toEqual([]);
  });
  it("uuid가 아닌 id는 404", async () => {
    expect((await request(app).get("/sessions/not-a-uuid").set(A)).status).toBe(404);
  });
});

describe("AI 실패", () => {
  it("질문 생성기가 fallback을 주면 그대로 대화가 이어진다", async () => {
    setup({ nextQuestion: async () => ({ reaction: "", question: "그 다음엔 어떻게 됐어?", choices: [], source: "fallback" }) });
    const { session } = await startSession();
    const res = await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "응" });
    expect(res.status).toBe(201);
    expect(res.body.aiMessage.content).toBe("그 다음엔 어떻게 됐어?");
  });
});

describe("공감 한마디", () => {
  it("공감과 질문을 줄바꿈으로 한 메시지에 저장하고, 초안에는 넣지 않는다", async () => {
    setup({ nextQuestion: async () => ({ reaction: "헉 바빴겠다", question: "제일 정신없던 순간은 언제야?", choices: [], source: "gemini" }) });
    const { session } = await startSession("학교");
    const res = await request(app).post(`/sessions/${session.id}/messages`).set(A).send({ content: "동아리도 하고 바빴어" });
    expect(res.body.aiMessage.content).toBe("헉 바빴겠다\n제일 정신없던 순간은 언제야?");
    const draft = await suggest(session.id);
    expect(draft.body.draft.content).toBe("동아리도 하고 바빴어");
  });
});

describe("그림일기", () => {
  async function diary() {
    const { session } = await startSession("공원");
    const done = await request(app).post(`/sessions/${session.id}/complete`).set(A).send({ content: "공원에 갔다." });
    expect(done.status).toBe(201);
    expect(done.body.diary.drawing).toBeNull();
    return done.body.diary.id as string;
  }
  const drawing = {
    v: 1,
    w: 342,
    h: 280,
    strokes: [
      { c: "#e5484d", s: 7, p: [10.04, 20, 30, 40.06, 50, 60] },
      { c: "#3DAA6A", s: 14, p: [5, 5] },
    ],
  };

  it("그림을 저장하면 상세와 목록에 함께 나온다", async () => {
    const id = await diary();
    const put = await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing });
    expect(put.status).toBe(200);
    expect(put.body.diary.drawing.strokes[0]).toEqual({ c: "#E5484D", s: 7, p: [10, 20, 30, 40.1, 50, 60] });
    expect((await request(app).get(`/diaries/${id}`).set(A)).body.diary.drawing.strokes).toHaveLength(2);
    expect((await request(app).get("/diaries").set(A)).body.diaries[0].drawing.w).toBe(342);
  });

  it("다시 저장하면 바뀌고, 지우면 null", async () => {
    const id = await diary();
    await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing });
    const one = { ...drawing, strokes: [drawing.strokes[1]] };
    expect((await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing: one })).body.diary.drawing.strokes).toHaveLength(1);
    expect((await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing: { ...drawing, strokes: [] } })).body.diary.drawing).toBeNull();
    await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing });
    const del = await request(app).delete(`/diaries/${id}/drawing`).set(A);
    expect(del.status).toBe(200);
    expect(del.body.diary.drawing).toBeNull();
  });

  it("형식이 틀리면 400", async () => {
    const id = await diary();
    const bad = [
      { ...drawing, v: 2 },
      { ...drawing, strokes: [{ c: "red", s: 5, p: [1, 2] }] },
      { ...drawing, strokes: [{ c: "#111111", s: 5, p: [1, 2, 3] }] },
      { ...drawing, strokes: [{ c: "#111111", s: 500, p: [1, 2] }] },
      { ...drawing, strokes: [{ c: "#111111", s: 5, p: new Array(40_002).fill(1) }] },
    ];
    for (const d of bad) expect((await request(app).put(`/diaries/${id}/drawing`).set(A).send({ drawing: d })).status).toBe(400);
    expect((await request(app).put(`/diaries/${id}/drawing`).set(A).send({})).status).toBe(400);
  });

  it("다른 사용자의 일기에는 그릴 수 없다", async () => {
    const id = await diary();
    expect((await request(app).put(`/diaries/${id}/drawing`).set(B).send({ drawing })).status).toBe(404);
    expect((await request(app).delete(`/diaries/${id}/drawing`).set(B)).status).toBe(404);
    expect((await request(app).get(`/diaries/${id}`).set(A)).body.diary.drawing).toBeNull();
  });
});

describe("직접 쓰는 일기", () => {
  const photo = "data:image/jpeg;base64," + "A".repeat(2000);

  it("대화 없이 쓰고, 목록에는 사진 없이 has_photo만", async () => {
    const res = await request(app)
      .post("/diaries")
      .set(A)
      .send({ content: " 첫눈이 왔다. ", title: "첫눈", mood: "좋음", weather: "눈", place: "집 앞", day: "2026-12-02", photo });
    expect(res.status).toBe(201);
    const d = res.body.diary;
    expect(d).toMatchObject({ content: "첫눈이 왔다.", title: "첫눈", mood: "좋음", weather: "눈", place: "집 앞", day: "2026-12-02", session_id: null, seed_word: "", favorite: false, has_photo: true });
    expect(d.photo).toBeUndefined();
    const list = (await request(app).get("/diaries").set(A)).body.diaries;
    expect(list[0].photo).toBeUndefined();
    expect((await request(app).get(`/diaries/${d.id}/photo`).set(A)).body.photo).toBe(photo);
    expect((await request(app).get(`/diaries/${d.id}/photo`).set(B)).status).toBe(404);
  });

  it("그림을 함께 저장할 수 있다", async () => {
    const drawing = { v: 1, w: 342, h: 280, strokes: [{ c: "#111111", s: 4, p: [1, 2, 3, 4] }] };
    const res = await request(app).post("/diaries").set(A).send({ content: "그렸다.", drawing });
    expect(res.status).toBe(201);
    expect(res.body.diary.drawing.strokes).toHaveLength(1);
  });

  it("기분·날씨는 정해진 값만, 본문은 필수", async () => {
    expect((await request(app).post("/diaries").set(A).send({ content: "a", mood: "행복" })).status).toBe(400);
    expect((await request(app).post("/diaries").set(A).send({ content: "a", weather: "태풍" })).status).toBe(400);
    expect((await request(app).post("/diaries").set(A).send({ content: "  " })).status).toBe(400);
    expect((await request(app).post("/diaries").set(A).send({ content: "a", photo: "data:image/png;base64,AA" })).status).toBe(400);
  });

  it("고치기·즐겨찾기·사진 바꾸기·지우기, 남의 일기는 404", async () => {
    const id = (await request(app).post("/diaries").set(A).send({ content: "처음", mood: "평온" })).body.diary.id;
    const patch = await request(app).patch(`/diaries/${id}`).set(A).send({ content: "고침", favorite: true, mood: null });
    expect(patch.body.diary).toMatchObject({ content: "고침", favorite: true, mood: null });
    expect((await request(app).patch(`/diaries/${id}`).set(B).send({ favorite: true })).status).toBe(404);
    expect((await request(app).put(`/diaries/${id}/photo`).set(A).send({ photo })).body.diary.has_photo).toBe(true);
    expect((await request(app).delete(`/diaries/${id}/photo`).set(A)).body.diary.has_photo).toBe(false);
    expect((await request(app).delete(`/diaries/${id}`).set(B)).status).toBe(404);
    expect((await request(app).delete(`/diaries/${id}`).set(A)).status).toBe(204);
    expect((await request(app).get(`/diaries/${id}`).set(A)).status).toBe(404);
  });

  it("대화로 만든 일기를 지우면 세션도 보관함에서 사라진다", async () => {
    const { session } = await startSession("공원");
    const id = (await request(app).post(`/sessions/${session.id}/complete`).set(A).send({ content: "공원에 갔다." })).body.diary.id;
    expect((await request(app).delete(`/diaries/${id}`).set(A)).status).toBe(204);
    expect((await request(app).get("/sessions").set(A)).body.sessions).toHaveLength(0);
  });
});

describe("한마디: 오늘의 질문", () => {
  it("고른 질문이 첫 AI 메시지가 된다", async () => {
    const res = await request(app).post("/sessions").set(A).send({ seedWord: "첫눈. 그걸로 충분했다.", question: "오늘 가장 좋았던 순간은?" });
    expect(res.status).toBe(201);
    expect(res.body.messages[0].content).toBe("오늘 가장 좋았던 순간은?");
  });
  it("그날의 질문 5개를 준다", async () => {
    const res = await request(app).get("/sessions/daily-questions?day=2026-12-13").set(A);
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(5);
  });
  it("목록에 없는 질문은 400", async () => {
    expect((await request(app).post("/sessions").set(A).send({ seedWord: "a", question: "아무 말" })).status).toBe(400);
  });
});

describe("앱 웹 화면 (webDir)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "hanmadi-web-"));
  writeFileSync(path.join(dir, "index.html"), "<html>앱</html>");
  writeFileSync(path.join(dir, "app.js"), "console.log(1)");
  const web = createApp({ authenticate: memoryAuthenticator(new MemoryStore()), questioner: new MockQuestioner(), webDir: dir });

  it("파일과 화면 주소는 앱을, API 호출은 API를 준다", async () => {
    expect((await request(web).get("/app.js")).text).toContain("console.log");
    const page = await request(web).get("/diaries/abc").set("Accept", "text/html");
    expect(page.text).toContain("앱");
    const apiCall = await request(web).get("/diaries/abc").set("Accept", "application/json");
    expect(apiCall.status).toBe(401);
  });
});
