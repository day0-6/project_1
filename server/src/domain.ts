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

export type Diary = {
  id: string;
  session_id: string;
  user_id: string;
  content: string;
  drawing: Drawing | null;
  created_at: string;
};

export type SessionSummary = Session & {
  answer_count: number;
  last_answer: string | null;
};

export type DiaryWithSeed = Diary & { seed_word: string };

/** 메인 화면에서 보여 주는 첫 질문. 앱과 문구를 맞춘다. */
export const OPENING_QUESTION = "오늘 가장 기억에 남는 단어 하나만 알려줄래?";
