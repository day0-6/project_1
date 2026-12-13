import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { MOODS, WEATHERS, type Diary, type DiaryPatch, type DiaryWithSeed, type Drawing, type NewDiary, type DraftSource, type EventType, type Message, type MessageRole, type Session, type SessionStatus, type SessionSummary, type Suggestion } from "../domain.js";
import { SessionAlreadyCompletedError, type Authenticator, type Repository } from "./types.js";

const SessionRow = z.object({
  id: z.string(),
  user_id: z.string(),
  seed_word: z.string(),
  status: z.enum(["in_progress", "completed"]),
  created_at: z.string(),
  updated_at: z.string(),
});
const MessageRow = z.object({
  id: z.string(),
  session_id: z.string(),
  role: z.enum(["ai", "user"]),
  content: z.string(),
  created_at: z.string(),
});
const SuggestionRow = z.object({
  content: z.string(),
  source: z.enum(["ai", "fallback"]),
  created_at: z.string(),
});
const nullable = <T extends z.ZodTypeAny>(t: T) => t.nullish().transform((v) => v ?? null);
const DiaryRow = z.object({
  id: z.string(),
  session_id: z.string().nullable(),
  user_id: z.string(),
  content: z.string(),
  // 마이그레이션 전 행이나 그림 없는 일기는 null
  drawing: z.unknown().optional().transform((v) => (v ?? null) as Drawing | null),
  title: nullable(z.string()),
  mood: nullable(z.enum(MOODS)),
  weather: nullable(z.enum(WEATHERS)),
  place: nullable(z.string()),
  day: nullable(z.string()),
  favorite: z.boolean().nullish().transform((v) => v ?? false),
  has_photo: z.boolean().nullish().transform((v) => v ?? false),
  created_at: z.string(),
});
const SessionWithMessagesRow = SessionRow.extend({
  messages: z.array(MessageRow.pick({ role: true, content: true, created_at: true }).extend({ kind: z.string() })),
});
const DiaryWithSessionRow = DiaryRow.extend({
  sessions: z.object({ seed_word: z.string() }).nullable(),
});

/** 목록·상세에 싣는 일기 칼럼. 사진(photo)은 크기 때문에 따로 받는다 */
const DIARY_COLUMNS = "id, session_id, user_id, content, drawing, title, mood, weather, place, day, favorite, has_photo, created_at, sessions(seed_word)";

/** API로 내보내는 메시지 칼럼 (kind·source는 서버 안에서만 쓴다) */
const MESSAGE_COLUMNS = "id, session_id, role, content, created_at";

/** 한 마디 테이블이 있는 Postgres 스키마 */
export const DB_SCHEMA = "hanmadi";

/** 사용자 토큰으로 접근하는 클라이언트. RLS가 그대로 적용된다. */
function createUserClient(url: string, anonKey: string, accessToken: string) {
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // 같은 Supabase 프로젝트의 다른 앱과 겹치지 않도록 별도 스키마를 쓴다 (supabase/migrations 참고)
    db: { schema: DB_SCHEMA },
  });
}
type UserClient = ReturnType<typeof createUserClient>;

type PgError = { message: string; code?: string };

function fail(op: string, error: PgError): never {
  // 사용자 일기 내용이 로그에 남지 않도록 메시지/코드만 기록
  throw new Error(`[supabase] ${op} 실패: ${error.code ?? ""} ${error.message}`);
}

function toDiaryWithSeed(row: z.infer<typeof DiaryWithSessionRow>): DiaryWithSeed {
  const { sessions, ...diary } = row;
  return { ...diary, seed_word: sessions?.seed_word ?? "" };
}

export class SupabaseRepository implements Repository {
  constructor(private readonly db: UserClient) {}

  async createSession(seedWord: string): Promise<Session> {
    const { data, error } = await this.db.from("sessions").insert({ seed_word: seedWord }).select().single();
    if (error) fail("createSession", error);
    return SessionRow.parse(data);
  }

  async getSession(id: string): Promise<Session | null> {
    const { data, error } = await this.db.from("sessions").select().eq("id", id).maybeSingle();
    if (error) fail("getSession", error);
    return data ? SessionRow.parse(data) : null;
  }

  async listSessions(status?: SessionStatus): Promise<SessionSummary[]> {
    let query = this.db
      .from("sessions")
      .select("*, messages(role, kind, content, created_at)")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) fail("listSessions", error);
    return z.array(SessionWithMessagesRow).parse(data).map(({ messages, ...session }) => {
      const answers = messages
        .filter((m) => m.role === "user" && m.kind === "chat")
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      return {
        ...session,
        // 첫 user 메시지는 시작 단어이므로 답변 수에서 제외
        answer_count: Math.max(answers.length - 1, 0),
        last_answer: answers.length > 1 ? (answers[answers.length - 1]?.content ?? null) : null,
      };
    });
  }

  async addMessage(sessionId: string, role: MessageRole, content: string): Promise<Message> {
    const { data, error } = await this.db
      .from("messages")
      .insert({ session_id: sessionId, role, content })
      .select(MESSAGE_COLUMNS)
      .single();
    if (error) fail("addMessage", error);
    return MessageRow.parse(data);
  }

  async listMessages(sessionId: string): Promise<Message[]> {
    const { data, error } = await this.db
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("session_id", sessionId)
      .eq("kind", "chat")
      .order("created_at", { ascending: true });
    if (error) fail("listMessages", error);
    return z.array(MessageRow).parse(data);
  }

  async addSuggestion(sessionId: string, content: string, source: DraftSource): Promise<Suggestion> {
    const { data, error } = await this.db
      .from("messages")
      .insert({ session_id: sessionId, role: "ai", kind: "suggestion", source, content })
      .select("content, source, created_at")
      .single();
    if (error) fail("addSuggestion", error);
    return SuggestionRow.parse(data);
  }

  async latestSuggestion(sessionId: string): Promise<Suggestion | null> {
    const { data, error } = await this.db
      .from("messages")
      .select("content, source, created_at")
      .eq("session_id", sessionId)
      .eq("kind", "suggestion")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) fail("latestSuggestion", error);
    return data ? SuggestionRow.parse(data) : null;
  }

  async completeSession(sessionId: string, content: string): Promise<Diary> {
    const { data, error } = await this.db.rpc("complete_session", {
      p_session_id: sessionId,
      p_content: content,
    });
    if (error) {
      if (error.message.includes("session_already_completed")) throw new SessionAlreadyCompletedError();
      fail("completeSession", error);
    }
    const { photo: _photo, ...diary } = data as Record<string, unknown>;
    return DiaryRow.parse(diary);
  }

  async createDiary(input: NewDiary): Promise<DiaryWithSeed> {
    const { data, error } = await this.db.from("diaries").insert(input).select(DIARY_COLUMNS).single();
    if (error) fail("createDiary", error);
    return toDiaryWithSeed(DiaryWithSessionRow.parse(data));
  }

  async updateDiary(id: string, patch: DiaryPatch): Promise<DiaryWithSeed | null> {
    const { data, error } = await this.db.from("diaries").update(patch).eq("id", id).select(DIARY_COLUMNS).maybeSingle();
    if (error) fail("updateDiary", error);
    return data ? toDiaryWithSeed(DiaryWithSessionRow.parse(data)) : null;
  }

  async deleteDiary(id: string): Promise<boolean> {
    const { data, error } = await this.db.from("diaries").delete().eq("id", id).select("session_id");
    if (error) fail("deleteDiary", error);
    const row = data?.[0] as { session_id: string | null } | undefined;
    if (!row) return false;
    if (row.session_id) {
      const { error: e2 } = await this.db.from("sessions").delete().eq("id", row.session_id);
      if (e2) fail("deleteDiary(session)", e2);
    }
    return true;
  }

  async getPhoto(id: string): Promise<string | null | undefined> {
    const { data, error } = await this.db.from("diaries").select("photo").eq("id", id).maybeSingle();
    if (error) fail("getPhoto", error);
    if (!data) return undefined;
    return (data as { photo: string | null }).photo ?? null;
  }

  async setPhoto(id: string, photo: string | null): Promise<DiaryWithSeed | null> {
    const { data, error } = await this.db.from("diaries").update({ photo }).eq("id", id).select(DIARY_COLUMNS).maybeSingle();
    if (error) fail("setPhoto", error);
    return data ? toDiaryWithSeed(DiaryWithSessionRow.parse(data)) : null;
  }

  async listDiaries(): Promise<DiaryWithSeed[]> {
    const { data, error } = await this.db
      .from("diaries")
      .select(DIARY_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) fail("listDiaries", error);
    return z.array(DiaryWithSessionRow).parse(data).map(toDiaryWithSeed);
  }

  async getDiary(id: string): Promise<DiaryWithSeed | null> {
    const { data, error } = await this.db
      .from("diaries")
      .select(DIARY_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (error) fail("getDiary", error);
    return data ? toDiaryWithSeed(DiaryWithSessionRow.parse(data)) : null;
  }

  async setDrawing(id: string, drawing: Drawing | null): Promise<DiaryWithSeed | null> {
    // RLS(diaries: update own)가 소유권을 보장한다. 남의 일기면 0행이 바뀌어 null
    const { data, error } = await this.db
      .from("diaries")
      .update({ drawing })
      .eq("id", id)
      .select(DIARY_COLUMNS)
      .maybeSingle();
    if (error) fail("setDrawing", error);
    return data ? toDiaryWithSeed(DiaryWithSessionRow.parse(data)) : null;
  }

  async logEvent(type: EventType, source?: DraftSource): Promise<void> {
    const { error } = await this.db.from("events").insert(source ? { type, source } : { type });
    if (error) fail("logEvent", error);
  }
}

/**
 * 사용자 액세스 토큰을 Supabase Auth로 검증하고,
 * 같은 토큰을 실은 클라이언트로 Repository를 만든다 (RLS 적용).
 */
export function createSupabaseAuthenticator(url: string, anonKey: string): Authenticator {
  return async (accessToken) => {
    const db = createUserClient(url, anonKey, accessToken);
    const { data, error } = await db.auth.getUser(accessToken);
    if (error || !data.user) {
      // 토큰 내용은 남기지 않고 원인만 기록
      console.warn(`[auth] 토큰 확인 실패: ${error?.status ?? ""} ${error?.message ?? "user 없음"}`);
      return null;
    }
    return { userId: data.user.id, repo: new SupabaseRepository(db) };
  };
}
