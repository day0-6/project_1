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

/** 한마디 화면의 '오늘의 질문'. 앱이 이 중 하나를 골라 보내고, 서버는 목록에 있는 것만 받는다. */
export const DAILY_QUESTIONS = [
  OPENING_QUESTION,
  "오늘 가장 좋았던 순간은?",
  "오늘을 한 단어로 표현한다면?",
  "지금 가장 듣고 싶은 말은?",
  "오늘 고마웠던 사람은?",
  "오늘 가장 오래 머문 곳은?",
] as const;
