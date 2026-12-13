import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Drawing } from "./types";

/** 그리던 그림을 기기에 임시 보관. 저장 전에 나가도 그대로 (원칙 3) */
const key = (diaryId: string) => `hanmadi:drawing:${diaryId}`;

export const localDrawing = {
  async get(diaryId: string): Promise<Drawing | null> {
    try {
      const raw = await AsyncStorage.getItem(key(diaryId));
      const d = raw ? (JSON.parse(raw) as Drawing) : null;
      return d && d.v === 1 && Array.isArray(d.strokes) ? d : null;
    } catch {
      return null;
    }
  },
  async set(diaryId: string, drawing: Drawing): Promise<void> {
    try {
      await AsyncStorage.setItem(key(diaryId), JSON.stringify(drawing));
    } catch {
      // 기기 저장 실패는 조용히 무시
    }
  },
  async clear(diaryId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key(diaryId));
    } catch {
      // 무시
    }
  },
};
