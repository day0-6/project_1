export type SessionStatus = "in_progress" | "completed";
export type MessageRole = "ai" | "user";
export type EventType = "session_started" | "diary_completed" | "session_resumed" | "draft_generated";
export type DraftSource = "ai" | "fallback";

export type Session = {
  id: string;
  user_id: string;
  seed_word: string;
  status: SessionStatus;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  session_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
};

/** 대화 종료 시 만든 일기 초안. messages에 role='ai', kind='suggestion'으로 저장된다. */
export type Suggestion = {
  content: string;
  source: DraftSource;
  created_at: string;
};

/**
 * 그림일기 그림. 크레파스 획을 좌표로 저장한다 (이미지가 아니라 벡터라서 작고, 어느 화면 크기에서도 다시 그릴 수 있다).
 * p는 [x0, y0, x1, y1, ...] 형태이며 좌표는 w×h 캔버스 기준이다.
 */
export type DrawingStroke = { c: string; s: number; p: number[] };
export type Drawing = { v: 1; w: number; h: number; strokes: DrawingStroke[] };

export const MOODS = ["최고", "좋음", "평온", "지침", "우울"] as const;
export const WEATHERS = ["맑음", "구름", "비", "눈", "바람"] as const;
export type Mood = (typeof MOODS)[number];
export type Weather = (typeof WEATHERS)[number];

/** 사용자가 직접 고르거나 적는 일기 정보 (AI는 관여하지 않는다) */
export type DiaryDetails = {
  title: string | null;
  mood: Mood | null;
  weather: Weather | null;
  place: string | null;
  /** 일기의 날짜 (YYYY-MM-DD). null이면 created_at 날짜 */
  day: string | null;
  favorite: boolean;
};

export type Diary = DiaryDetails & {
  id: string;
  /** 대화 없이 직접 쓴 일기는 null */
  session_id: string | null;
  user_id: string;
  content: string;
  drawing: Drawing | null;
  /** 사진 자체는 GET /diaries/:id/photo로 따로 받는다 */
  has_photo: boolean;
  created_at: string;
};

export type NewDiary = Partial<Omit<DiaryDetails, "favorite">> & { content: string; drawing?: Drawing | null; photo?: string | null };
export type DiaryPatch = Partial<DiaryDetails> & { content?: string };

export type SessionSummary = Session & {
  answer_count: number;
  last_answer: string | null;
};

export type DiaryWithSeed = Diary & { seed_word: string };

/** 메인 화면에서 보여 주는 첫 질문. 앱과 문구를 맞춘다. */
export const OPENING_QUESTION = "오늘 가장 기억에 남는 단어 하나만 알려줄래?";

/**
 * 한마디 화면의 '오늘의 질문' 모음. 날마다 다른 질문이 앞에 오고(dailyQuestions), 앱의 '다른 질문'은 다음 것을 보여 준다.
 * 한 단어나 한 문장으로 답할 수 있고 부담 없는 것만 둔다. 서버는 이 목록에 있는 질문으로만 대화를 시작한다.
 */
export const DAILY_QUESTIONS = [
  OPENING_QUESTION,
  "오늘 가장 좋았던 순간은?",
  "오늘을 한 단어로 표현한다면?",
  "지금 가장 듣고 싶은 말은?",
  "오늘 고마웠던 사람은?",
  "오늘 가장 오래 머문 곳은?",
  "오늘 처음 한 일은 뭐야?",
  "오늘 먹은 것 중에 기억나는 건?",
  "오늘 누구랑 가장 많이 이야기했어?",
  "오늘 웃었던 순간이 있었어?",
  "오늘 하기 싫었던 일은?",
  "오늘 생각보다 쉬웠던 일은?",
  "오늘 미뤄 둔 일이 있어?",
  "오늘 몸 상태를 한 단어로 말하면?",
  "오늘 들은 말 중에 기억나는 건?",
  "오늘 본 것 중에 기억나는 장면은?",
  "오늘 날씨는 어땠어?",
  "오늘 가장 바빴던 때는 언제야?",
  "오늘 쉬었던 순간은?",
  "오늘 하루 중 제일 조용했던 때는?",
  "오늘 새로 알게 된 건?",
  "오늘 나에게 잘했다고 해 주고 싶은 일은?",
  "오늘 마음에 걸린 일이 있어?",
  "오늘 기다렸던 일이 있었어?",
  "오늘 연락한 사람은?",
  "오늘 걸어간 길에서 본 건?",
  "오늘 들은 노래가 있어?",
  "오늘 가장 오래 한 일은?",
  "오늘 손에 가장 많이 쥐고 있던 건?",
  "오늘 하루를 색으로 말하면?",
  "오늘 놀랐던 일이 있어?",
  "오늘 아쉬웠던 순간은?",
  "오늘 끝낸 일이 있어?",
  "오늘 시작한 일이 있어?",
  "오늘 가장 편했던 곳은?",
  "오늘 누군가에게 한 말 중 기억나는 건?",
  "오늘 하루 중 다시 해 보고 싶은 순간은?",
  "지금 어디에 있어?",
  "지금 가장 하고 싶은 건?",
  "지금 기분을 날씨로 말하면?",
] as const;

/** 2026-01-01부터 센 날짜 번호. 같은 날이면 누구에게나 같은 질문이 먼저 온다 */
function dayIndex(day: string): number {
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isNaN(t) ? 0 : Math.floor((t - Date.UTC(2026, 0, 1)) / 86_400_000);
}

/** 그날의 질문 순서: 오늘의 질문이 맨 앞, 나머지는 '다른 질문'으로 차례대로 */
export function dailyQuestions(day: string, count = 5): string[] {
  const n = DAILY_QUESTIONS.length;
  const start = (((dayIndex(day) * 7) % n) + n) % n; // 7씩 건너 비슷한 질문이 이어서 나오지 않게
  return Array.from({ length: Math.min(count, n) }, (_, i) => DAILY_QUESTIONS[(start + i * 11) % n] as string);
}
