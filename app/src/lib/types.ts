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

export type Diary = {
  id: string;
  session_id: string;
  content: string;
  drawing: Drawing | null;
  created_at: string;
  seed_word: string;
};

/** 대화 종료 시 일기 초안. ai = 내 답을 일기 문체로 정리, fallback = 내 답을 이어 붙임 */
export type DraftSuggestion = { content: string; source: "ai" | "fallback" };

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
