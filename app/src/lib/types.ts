// 서버 응답 타입 (server/src/domain.ts와 맞춘다)
export type SessionStatus = "in_progress" | "completed";

export type Session = {
  id: string;
  seed_word: string;
  status: SessionStatus;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  session_id: string;
  role: "ai" | "user";
  content: string;
  created_at: string;
};

export type SessionSummary = Session & { answer_count: number; last_answer: string | null };

/** 그림일기 그림: 크레파스 획 좌표. p = [x0, y0, x1, y1, ...], 좌표는 w×h 기준 */
export type DrawingStroke = { c: string; s: number; p: number[] };
export type Drawing = { v: 1; w: number; h: number; strokes: DrawingStroke[] };

export const MOODS = ["최고", "좋음", "평온", "지침", "우울"] as const;
export const WEATHERS = ["맑음", "구름", "비", "눈", "바람"] as const;
export type Mood = (typeof MOODS)[number];
export type Weather = (typeof WEATHERS)[number];

export type Diary = {
  id: string;
  /** 대화 없이 직접 쓴 일기는 null */
  session_id: string | null;
  content: string;
  drawing: Drawing | null;
  title: string | null;
  mood: Mood | null;
  weather: Weather | null;
  place: string | null;
  /** YYYY-MM-DD. null이면 created_at 날짜 */
  day: string | null;
  favorite: boolean;
  has_photo: boolean;
  created_at: string;
  /** 대화로 만든 일기의 시작 단어. 직접 쓴 일기는 "" */
  seed_word: string;
};

export type DiaryFields = {
  title?: string | null;
  content?: string;
  mood?: Mood | null;
  weather?: Weather | null;
  place?: string | null;
  day?: string | null;
  favorite?: boolean;
};
export type NewDiary = DiaryFields & { content: string; drawing?: Drawing | null; photo?: string | null };

/** 대화 종료 시 일기 초안. ai = 내 답을 일기 문체로 정리, fallback = 내 답을 이어 붙임 */
/** title: 내용에 맞춘 추천 제목 (옛 서버는 안 줄 수 있다) */
export type DraftSuggestion = { content: string; source: "ai" | "fallback"; title?: string };

export type Conversation = {
  session: Session;
  messages: Message[];
  choices: string[];
  suggestFinish: boolean;
};

export type Turn = {
  userMessage: Message;
  /** 사용자가 그만하자고 하면(stop) 질문이 없다 */
  aiMessage: Message | null;
  choices: string[];
  suggestFinish: boolean;
  /** "이제 그만해" 등 → 바로 다듬기 화면으로 */
  stop: boolean;
};
