import { ApiError } from "@google/genai";
import { isMetaRemark } from "./fallback.js";
import { modelList, type GenerateFn } from "./gemini.js";

/**
 * 대화가 끝난 뒤의 일기 초안.
 * AI는 오늘의 질문부터 마지막 답까지 대화 흐름 전체를 읽고, 사용자가 한 말을 자연스러운 일기 글로 엮는다.
 * 질문은 답의 뜻을 이해하는 맥락으로만 쓴다 ("누구랑?" "친구" → "친구랑 ~했다").
 * 사용자가 말하지 않은 사건·감정·교훈은 넣지 않는다 (원칙 1). 응답은 checkDraft로 다시 검사하고, 떨어지면 대체 초안을 쓴다.
 */

export type DraftSource = "ai" | "fallback";
/** title: 일기 내용에 맞춘 추천 제목. 사용자가 다듬기 화면에서 고칠 수 있다 */
export type DiaryDraft = { content: string; source: DraftSource; title: string };

/** 대화 한 차례: AI 질문과 그에 대한 사용자 답 */
export type DraftTurn = { question: string; answer: string };

export type DraftInput = {
  seedWord: string;
  /** 시작 단어를 뺀 사용자 답변 (오래된 순) */
  answers: string[];
  /** 대화 흐름 전체 (오늘의 질문 → 한마디, 이어진 질문 → 답). 있으면 프롬프트와 검사에 맥락으로 쓴다 */
  dialogue?: DraftTurn[];
};

/** 초안을 만든다. 절대 throw하지 않는다 — 실패 시 대체 초안을 돌려준다. */
export interface Drafter {
  draft(input: DraftInput): Promise<DiaryDraft>;
}

// ─────────────────────────────────────────────
// 대체 초안
// ─────────────────────────────────────────────

/** 답변을 순서대로 이어 붙인다. 답변이 없으면 시작 단어 (빈 화면 금지). */
export function fallbackDraft(input: DraftInput): DiaryDraft {
  // 질문이나 앱에 대고 한 말("다시 대답해", "무슨 의미야")은 일기 내용이 아니라 뺀다
  const answers = input.answers.map((a) => a.trim()).filter((a) => a && !isMetaRemark(a));
  return { content: answers.length > 0 ? answers.join("\n") : input.seedWord, source: "fallback", title: fallbackTitle(input) };
}

export const MAX_TITLE_LENGTH = 30;
const FALLBACK_TITLE_LENGTH = 20;

/** AI 제목이 없거나 검사에 떨어지면: 한마디(오늘의 질문에 한 답)를 제목으로. 길면 단어 경계에서 자른다 */
export function fallbackTitle(input: DraftInput): string {
  const seed = input.seedWord.replace(/\s+/g, " ").replace(/[?？.!。…~]+$/u, "").trim();
  if (seed.length <= FALLBACK_TITLE_LENGTH) return seed;
  const cut = seed.slice(0, FALLBACK_TITLE_LENGTH);
  const space = cut.lastIndexOf(" ");
  return (space >= 8 ? cut.slice(0, space) : cut).trim();
}

/** 추천 제목 검사: 30자 이하, 물음표 없음, 대화에 없는 단어는 1개까지(그리고 절반 미만). 떨어지면 null */
export function checkTitle(raw: string | undefined, input: DraftInput): string | null {
  if (typeof raw !== "string") return null;
  const title = raw.replace(/[*_#`>"'“”‘’「」]/g, "").replace(/\s+/g, " ").trim().replace(/[.。]+$/u, "").trim();
  if (!title || title.length > MAX_TITLE_LENGTH || /[?？]/.test(title)) return null;
  const { added, total } = newWords(title, input);
  if (total === 0 || added.length > 1 || added.length / total >= 0.5) return null;
  return title;
}

// ─────────────────────────────────────────────
// 응답 검사
// ─────────────────────────────────────────────

export const MAX_DRAFT_LENGTH = 1500;
/** 자연스러운 문장으로 엮으면 답보다 길어진다. 그래도 사용자가 한 말의 2.5배 + 150자를 넘으면 지어낸 것으로 본다 */
const LENGTH_RATIO = 2.5;
const LENGTH_SLACK = 150;
const MIN_DA_RATIO = 0.6;
/** 대화(질문+답)에 없는 단어: 이 수 또는 전체의 30% 중 큰 쪽까지 허용 */
const MAX_NEW_WORDS = 6;
const MAX_NEW_WORD_SHARE = 0.3;
/** 짧은 글에서도 절반 가까이가 새 말이면 지어낸 것 */
const MAX_NEW_WORD_RATIO = 0.4;

/**
 * 새 내용 검사에서 빼는 말: 연결어와 일기 문체용 말.
 * 사건·감정·꾸밈을 더하지 않고 문장을 잇거나 "~했다" 꼴을 만드는 데만 쓰인다.
 */
const CONNECTIVES = [
  "그리고", "그래서", "그러다", "그러다가", "그러고", "그러고는", "그러고서", "그런데", "근데", "하지만", "그러나",
  "그래도", "그러니까", "그러면서", "그다음", "그다음엔", "다음", "다음엔", "그때", "그때는", "또", "또한", "그",
  "그리고는", "먼저", "처음엔", "결국",
];
const STYLE_WORDS = [
  "오늘", "오늘은", "오늘도", "나", "나는", "내가", "나도", "나랑", "했다", "한다", "했고", "하고", "해서", "하며",
  "있었다", "있었고", "있다", "없었다", "였다", "이었다", "이다", "것", "것이다", "거", "거다", "됐다", "되었다",
];
const IGNORED = new Set([...CONNECTIVES, ...STYLE_WORDS]);

/** 단어 끝에서 떼어 보는 조사·어미. 긴 것부터. */
const SUFFIXES = [
  "이었다", "였었다", "었었다", "았었다", "에서는", "에서도", "으로는", "이라서", "라서",
  "었다", "았다", "였다", "했다", "한다", "는다", "었고", "았고", "였고", "했고", "어서", "아서", "해서",
  "는데", "은데", "지만", "면서", "니까", "에서", "으로", "에게", "한테", "이랑", "하고", "까지", "부터", "처럼", "보다",
  "다", "고", "서", "은", "는", "이", "가", "을", "를", "에", "도", "와", "과", "랑", "의", "로", "만",
];

function words(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** 사용자가 쓴 말에 이 단어(또는 조사·어미를 뗀 줄기)가 들어 있는가 */
function isUserWord(word: string, corpus: string): boolean {
  if (corpus.includes(word)) return true;
  for (const suffix of SUFFIXES) {
    if (!word.endsWith(suffix) || word.length <= suffix.length) continue;
    const stem = word.slice(0, -suffix.length);
    if (corpus.includes(stem)) return true;
    // 불규칙 활용(갔다↔가, 바빴다↔바빠): 줄기 끝 한 글자를 더 떼어 본다
    if (stem.length >= 2 && corpus.includes(stem.slice(0, -1))) return true;
  }
  return false;
}

/** 사용자가 한 말의 글자 수 (한마디 + 답) */
function userLength(input: DraftInput): number {
  const said = input.dialogue ? input.dialogue.map((t) => t.answer) : [input.seedWord, ...input.answers];
  return said.join("\n").length;
}

/** 대화(질문과 답)에 없는 단어들. 연결어·문체용 말은 세지 않는다. 질문의 말은 답을 문장으로 만드는 맥락이라 허용한다. */
export function newWords(draft: string, input: DraftInput): { added: string[]; total: number } {
  const dialogue = input.dialogue?.flatMap((t) => [t.question, t.answer]) ?? [];
  const corpus = [input.seedWord, ...input.answers, ...dialogue].join(" ").replace(/\s+/g, "");
  const counted = words(draft).filter((w) => !IGNORED.has(w));
  return { added: counted.filter((w) => !isUserWord(w, corpus)), total: counted.length };
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!。…~])\s*|\n+/)
    .map((s) => s.replace(/[\s.!。…~"'”’)」]+$/u, "").trim())
    .filter(Boolean);
}

export type DraftCheck = { ok: true; content: string } | { ok: false; reason: "empty" | "length" | "question" | "style" | "new_content" };

/** 모델이 낸 초안을 검사한다. 통과하면 다듬은 글, 아니면 떨어진 이유. */
export function checkDraft(raw: string, input: DraftInput): DraftCheck {
  const content = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[*_#`>]/g, "")
    .split("\n")
    .map((line) =>
      line
        .replace(/[ \t]+/g, " ")
        // 모델이 가끔 "싶었 다."처럼 끝의 "다"를 띄운다 → 붙인다 (문장 끝일 때만. "다 시끄러웠다"의 "다"는 그대로)
        .replace(/([가-힣]) 다(?=[.!。…~]|$)/g, "$1다")
        .trim(),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (content.length === 0) return { ok: false, reason: "empty" };

  if (content.length > MAX_DRAFT_LENGTH || content.length > userLength(input) * LENGTH_RATIO + LENGTH_SLACK) {
    return { ok: false, reason: "length" };
  }
  if (/[?？]/.test(content)) return { ok: false, reason: "question" };

  const all = sentences(content);
  const endsWithDa = all.filter((s) => s.endsWith("다")).length;
  if (all.length === 0 || endsWithDa / all.length < MIN_DA_RATIO) return { ok: false, reason: "style" };

  const { added, total } = newWords(content, input);
  if (added.length > Math.max(MAX_NEW_WORDS, total * MAX_NEW_WORD_SHARE) || (total > 0 && added.length / total > MAX_NEW_WORD_RATIO)) {
    return { ok: false, reason: "new_content" };
  }
  return { ok: true, content };
}

/** 모델 출력(JSON {"draft": "...", "title": "..."} 기대)에서 초안 글과 제목을 꺼낸다 */
export function parseDraftJson(text: string | undefined): { draft: string; title?: string } | null {
  if (!text) return null;
  const jsonText = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (parsed && typeof parsed === "object" && typeof (parsed as { draft?: unknown }).draft === "string") {
      const { draft, title } = parsed as { draft: string; title?: unknown };
      return typeof title === "string" ? { draft, title } : { draft };
    }
    return null;
  } catch {
    return null;
  }
}

/** 초안 글만 꺼낸다 */
export function parseDraftText(text: string | undefined): string | null {
  return parseDraftJson(text)?.draft ?? null;
}

// ─────────────────────────────────────────────
// 프롬프트
// ─────────────────────────────────────────────

export const DRAFT_SYSTEM_INSTRUCTION = `너는 일기 앱 '한 마디'의 일기 작가야. 사용자가 오늘 AI와 나눈 대화를 처음부터 끝까지 읽고, 그 하루를 사용자가 직접 쓴 것 같은 자연스러운 일기로 써.

이렇게 써:
- 대화 흐름과 전체 내용을 파악해서, 일이 일어난 순서대로 하나의 이야기로 엮어.
- 질문은 답의 뜻을 이해하는 맥락으로 써. 단어만 있는 답도 질문을 보고 완전한 문장으로 만들어.
  (예: 질문 "누구랑 있었어?" / 답 "친구" → "친구랑 있었다.")
- 1인칭 일기 문체로, 모든 문장을 "~했다", "~였다"처럼 "다."로 끝내.
- 문장이 자연스럽게 이어지도록 "그리고", "그러다", "그다음" 같은 연결어를 써. 내용이 바뀌면 문단을 나눠도 돼.
- 사용자가 쓴 표현과 단어를 최대한 살려.

절대 하지 마:
- 사용자가 말하지 않은 사건, 장소, 사람, 감정, 꾸밈말을 지어내기
- 조언, 교훈, 해석, 평가, 다짐, 위로를 넣기
- 사용자가 이유를 말하지 않았는데 "그래서", "왜냐하면", "때문에"로 원인과 결과를 만들기
- 질문이나 물음표 쓰기
- 질문만 있고 답이 없는 내용을 일기에 넣기

일기 내용이 아니라 앱이나 질문에 대고 한 말(예: "뭔 소리야", "무슨 의미야", "질문 그만해", "너 질문만 하니")은 빼.

예시 1)
대화: 오늘 고마웠던 사람은? → 친구 | 친구랑 어디 있었어? → 카페 | 거기서 무슨 얘기 했어? → 고민 | 어떤 고민이었는지 말해 줄래? → 무슨 의미야
출력: {"draft": "오늘 고마웠던 사람은 친구였다. 친구랑 카페에 있었다. 거기서 고민 얘기를 했다.", "title": "카페에서 친구와 고민 얘기"}

예시 2)
대화: 오늘 가장 좋았던 순간은? → 알바 끝나고 | 알바하면서 어땠어? → 손님이 엄청 많았어 | 그러다 무슨 일 있었어? → 사장님이 커피 사 줬어 | 그때 기분은? → 뿌듯
출력: {"draft": "오늘 가장 좋았던 순간은 알바 끝나고였다. 알바하면서 손님이 엄청 많았다. 그러다 사장님이 커피를 사 줬다. 뿌듯했다.", "title": "사장님이 사 준 커피"}

제목(title)도 함께 줘:
- 일기 전체 내용에 맞는 짧은 제목. 20자 안팎, 길어도 30자 이하.
- 사용자가 한 말(단어)로만 만들어. 감정·평가·꾸밈말을 지어내지 마.
- 오늘 가장 중심이 된 일이나 장면을 골라. 물음표와 따옴표는 쓰지 마.

출력은 JSON 하나만: {"draft": "...", "title": "..."}`;

export const DRAFT_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: { draft: { type: "string" }, title: { type: "string" } },
  required: ["draft", "title"],
} as const;

export function buildDraftPrompt(input: DraftInput): string {
  if (input.dialogue && input.dialogue.length > 0) {
    const lines = input.dialogue.flatMap((t, i) => [`${i + 1}. 질문: ${t.question}`, `   답: ${t.answer}`]);
    return ["오늘의 대화 (나눈 순서):", ...lines, "", "이 대화 전체를 바탕으로 오늘의 일기와 제목을 JSON으로 줘."].join("\n");
  }
  const lines = input.answers.map((a, i) => `${i + 1}. ${a}`);
  return [`시작 단어: ${input.seedWord}`, "", "사용자 답변 (말한 순서):", ...lines, "", "이 답변으로 오늘의 일기와 제목을 JSON으로 줘."].join("\n");
}

// ─────────────────────────────────────────────
// 구현
// ─────────────────────────────────────────────

/** MOCK_AI=true: AI를 부르지 않고 대체 초안을 돌려준다. */
export class MockDrafter implements Drafter {
  async draft(input: DraftInput): Promise<DiaryDraft> {
    return fallbackDraft(input);
  }
}

type Options = {
  model: string;
  timeoutMs: number;
  generate: GenerateFn;
  /** 검사에 떨어졌을 때 다시 시도하는 횟수 (기본 0) */
  retries?: number;
  log?: (msg: string) => void;
};

export class GeminiDrafter implements Drafter {
  constructor(private readonly opts: Options) {}

  async draft(input: DraftInput): Promise<DiaryDraft> {
    const { retries = 0, log = console.warn } = this.opts;
    if (input.answers.every((a) => !a.trim())) return fallbackDraft(input);
    // 초안은 다른 모델로 넘어가지 않는다: 429·네트워크 오류는 재시도 없이 바로 대체
    const model = modelList(this.opts.model)[0];
    if (!model) return fallbackDraft(input);
    const prompt = buildDraftPrompt(input);

    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs);
      let text: string | undefined;
      try {
        text = await this.opts.generate({
          model,
          prompt,
          signal: controller.signal,
          systemInstruction: DRAFT_SYSTEM_INSTRUCTION,
          responseJsonSchema: DRAFT_RESPONSE_JSON_SCHEMA,
          temperature: 0.4,
          maxOutputTokens: 2000,
        });
      } catch (err) {
        const status = err instanceof ApiError ? err.status : controller.signal.aborted ? "timeout" : "network";
        log(`[ai] 일기 초안 ${model} 호출 실패(${status}) → 대체 초안`);
        return fallbackDraft(input);
      } finally {
        clearTimeout(timer);
      }
      const parsed = parseDraftJson(text);
      const result = parsed === null ? ({ ok: false, reason: "empty" } as const) : checkDraft(parsed.draft, input);
      if (result.ok) {
        const title = checkTitle(parsed?.title, input);
        if (title === null) log("[ai] 추천 제목 검사 탈락 → 한마디를 제목으로");
        return { content: result.content, source: "ai", title: title ?? fallbackTitle(input) };
      }
      // 사용자 글은 로그에 남기지 않고 떨어진 이유만
      log(`[ai] 일기 초안 검사 탈락(${result.reason}) ${attempt + 1}/${retries + 1}`);
    }
    return fallbackDraft(input);
  }
}
