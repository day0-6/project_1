import { ApiError, kindFromStatus, messageFromBody } from "./apiError";
import { config } from "./config";
import { supabase } from "./supabase";
import type { Conversation, Diary, DiaryFields, Drawing, NewDiary, DraftSuggestion, Session, SessionStatus, SessionSummary, Turn } from "./types";

/** 서버의 AI 시간 제한(최대 30초)보다 길게: AI가 늦어도 서버가 예비 질문을 돌려줄 때까지 기다린다 */
const TIMEOUT_MS = 40000;

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("unauthorized", "다시 로그인해 주세요.", 401);
  return token;
}

async function request<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  const token = await accessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError("network", "연결이 안 돼요.");
  } finally {
    clearTimeout(timer);
  }
  const json: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) await supabase.auth.signOut();
    throw new ApiError(kindFromStatus(res.status), messageFromBody(json) ?? "문제가 생겼어요.", res.status);
  }
  return json as T;
}

export const api = {
  /** question: 한마디 화면에서 고른 오늘의 질문 (없으면 기본 첫 질문) */
  startSession: (seedWord: string, question?: string) =>
    request<Conversation>("POST", "/sessions", question ? { seedWord, question } : { seedWord }),
  dailyQuestions: (day: string) => request<{ questions: string[] }>("GET", `/sessions/daily-questions?day=${day}`),
  getSession: (id: string) => request<Omit<Conversation, "choices">>("GET", `/sessions/${id}`),
  resumeSession: (id: string) => request<Conversation>("POST", `/sessions/${id}/resume`),
  sendMessage: (id: string, content: string) => request<Turn>("POST", `/sessions/${id}/messages`, { content }),
  getSuggestion: (id: string) =>
    request<{ seedWord: string; draft: DraftSuggestion }>("POST", `/sessions/${id}/suggestion`),
  complete: (id: string, content: string) =>
    request<{ diary: Diary }>("POST", `/sessions/${id}/complete`, { content }),
  listSessions: (status?: SessionStatus) =>
    request<{ sessions: SessionSummary[] }>("GET", `/sessions${status ? `?status=${status}` : ""}`),
  listDiaries: () => request<{ diaries: Diary[] }>("GET", "/diaries"),
  getDiary: (id: string) => request<{ diary: Diary }>("GET", `/diaries/${id}`),
  saveDrawing: (id: string, drawing: Drawing) => request<{ diary: Diary }>("PUT", `/diaries/${id}/drawing`, { drawing }),
  deleteDrawing: (id: string) => request<{ diary: Diary }>("DELETE", `/diaries/${id}/drawing`),
  createDiary: (diary: NewDiary) => request<{ diary: Diary }>("POST", "/diaries", diary),
  updateDiary: (id: string, fields: DiaryFields) => request<{ diary: Diary }>("PATCH", `/diaries/${id}`, fields),
  deleteDiary: (id: string) => request<null>("DELETE", `/diaries/${id}`),
  getPhoto: (id: string) => request<{ photo: string | null }>("GET", `/diaries/${id}/photo`),
  savePhoto: (id: string, photo: string) => request<{ diary: Diary }>("PUT", `/diaries/${id}/photo`, { photo }),
  deletePhoto: (id: string) => request<{ diary: Diary }>("DELETE", `/diaries/${id}/photo`),
};

export type { Session };
