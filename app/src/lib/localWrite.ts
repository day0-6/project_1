import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Mood, Weather } from "./types";

/** 쓰던 일기를 기기에 보관. 저장 전에 나가도 그대로 (원칙 3) */
export type WriteDraft = {
  title: string;
  content: string;
  mood: Mood | null;
  weather: Weather | null;
  place: string;
  day: string;
  photo: string | null;
};

const key = (id: string) => `hanmadi:write:${id}`;

export const localWrite = {
  async get(id: string): Promise<WriteDraft | null> {
    try {
      const raw = await AsyncStorage.getItem(key(id));
      return raw ? (JSON.parse(raw) as WriteDraft) : null;
    } catch {
      return null;
    }
  },
  async set(id: string, draft: WriteDraft): Promise<boolean> {
    try {
      await AsyncStorage.setItem(key(id), JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  },
  async clear(id: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key(id));
    } catch {
      // 무시
    }
  },
};

/** 새 일기의 그림은 일기가 생기기 전이라 이 키로 기기에 둔다 */
export const NEW_DIARY = "new";
