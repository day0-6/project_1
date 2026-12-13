import { describe, expect, it } from "vitest";
import { dailyQuestions, DAILY_QUESTIONS } from "../src/domain.js";
import { isStopRequest, toDraftInput } from "../src/lib/conversation.js";

describe("isStopRequest", () => {
  it.each(["이제 그만해", "그만", "됐어", "그만 물어봐", "질문 그만해!!", "여기까지 할래", "끝", "아니 그만하라고", "제발 그만ㅠㅠ", "Stop"])(
    "그만하자는 말: %s",
    (text) => expect(isStopRequest(text)).toBe(true),
  );
  it.each(["그만두고 싶었어", "끝나고 집에 갔어", "그만큼 바빴어", "끝내줬어", "여기까지 왔어", "됐어 이제 집에 갈래", "응", "휴식", "혹시 너 질문귀신이니??"])(
    "일기 내용일 수 있는 말: %s",
    (text) => expect(isStopRequest(text)).toBe(false),
  );
});

describe("toDraftInput", () => {
  it("대화 흐름 전체를 질문→답으로 묶고, 공감 줄은 빼고 질문만, 그만 요청은 뺀다", () => {
    const at = "2026-12-13T00:00:00Z";
    const m = (role: "ai" | "user", content: string) => ({ id: content, session_id: "s", role, content, created_at: at });
    const session = { id: "s", user_id: "u", seed_word: "친구", status: "in_progress" as const, created_at: at, updated_at: at };
    const input = toDraftInput(session, [
      m("ai", "오늘 고마웠던 사람은?"),
      m("user", "친구"),
      m("ai", "친구가 고마웠구나.\n친구랑 어디 있었어?"),
      m("user", "카페"),
      m("ai", "거기서 뭐 했어?"),
      m("user", "이제 그만해"),
    ]);
    expect(input.dialogue).toEqual([
      { question: "오늘 고마웠던 사람은?", answer: "친구" },
      { question: "친구랑 어디 있었어?", answer: "카페" },
    ]);
    expect(input.answers).toEqual(["카페"]);
  });
});

describe("dailyQuestions", () => {
  it("날마다 맨 앞 질문이 바뀌고, 모두 목록 안의 서로 다른 질문", () => {
    const firsts = new Set(Array.from({ length: 10 }, (_, i) => dailyQuestions(`2026-12-${String(i + 10).padStart(2, "0")}`)[0]));
    expect(firsts.size).toBe(10);
    const today = dailyQuestions("2026-12-13");
    expect(new Set(today).size).toBe(5);
    for (const q of today) expect(DAILY_QUESTIONS).toContain(q);
  });
});

describe("예비 질문 (AI 없이)", () => {
  it("한마디가 문장이면 따옴표로 되묻지 않고, 질문에 대고 한 말에는 오늘 이야기로 돌아간다", async () => {
    const { pickPresetQuestion } = await import("../src/ai/fallback.js");
    const seed = "개발이 잘 안돼, 돈도 없고";
    const first = pickPresetQuestion({ seedWord: seed, history: [{ role: "ai", content: "오늘 마음에 걸린 일이 있어?" }, { role: "user", content: seed }] }, "mock");
    expect(first.question).not.toContain("'");
    const meta = pickPresetQuestion(
      { seedWord: seed, history: [{ role: "ai", content: "q" }, { role: "user", content: seed }, { role: "ai", content: first.question }, { role: "user", content: "?다시 대답해" }] },
      "mock",
    );
    expect(meta.question).not.toContain("다시 대답해");
    expect(meta.question).toMatch(/오늘/);
  });

describe("예비 질문: 아니·없어 같은 답", () => {
  it("되묻지 않고 하루의 다른 쪽을 묻는다", async () => {
    const { pickPresetQuestion, isNothingAnswer } = await import("../src/ai/fallback.js");
    for (const a of ["아니", "아니, 없어", "없어요", "몰라", "그냥", "딱히 없어"]) expect(isNothingAnswer(a)).toBe(true);
    for (const a of ["아니 근데 친구가", "알바", "없어진 지갑"]) expect(isNothingAnswer(a)).toBe(false);
    const first = pickPresetQuestion({ seedWord: "아니", history: [{ role: "ai", content: "오늘 마음에 걸린 일이 있어?" }, { role: "user", content: "아니" }] }, "mock");
    expect(first.question).not.toContain("아니");
    expect(first.question).toMatch(/오늘/);
    const later = pickPresetQuestion(
      { seedWord: "알바", history: [{ role: "ai", content: "q" }, { role: "user", content: "알바" }, { role: "ai", content: "그때 누가 옆에 있었어?" }, { role: "user", content: "없어" }] },
      "mock",
    );
    expect(later.question).not.toContain("'없어'");
  });
});

});
