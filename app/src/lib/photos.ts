import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import { api } from "./api";

/** 서버 상한(700,000자)보다 넉넉히 작게 */
const MAX_CHARS = 650_000;
const PREFIX = "data:image/jpeg;base64,";

/** 사진 보관함에서 하나 골라 줄인 jpeg data URI로. 취소하면 null */
export async function pickPhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsMultipleSelection: false });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  for (const [width, compress] of [[1080, 0.7], [800, 0.6], [600, 0.5]] as const) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (asset.width > width) context.resize({ width });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    const uri = saved.base64 ? PREFIX + saved.base64.replace(/^data:image\/\w+;base64,/, "") : null;
    if (uri && uri.length <= MAX_CHARS) return uri;
  }
  throw new Error("photo_too_large");
}

/** 내려받은 사진은 앱이 켜져 있는 동안 기억한다 */
const cache = new Map<string, string | null>();

export const photoCache = {
  set(id: string, photo: string | null) {
    cache.set(id, photo);
  },
  forget(id: string) {
    cache.delete(id);
  },
};

/** 일기 사진. has가 false면 받지 않는다 */
export function useDiaryPhoto(id: string, has: boolean): string | null {
  const [photo, setPhoto] = useState<string | null>(() => (has ? (cache.get(id) ?? null) : null));
  useEffect(() => {
    if (!has) {
      setPhoto(null);
      return;
    }
    const known = cache.get(id);
    if (known) {
      setPhoto(known);
      return;
    }
    let active = true;
    api
      .getPhoto(id)
      .then(({ photo: p }) => {
        cache.set(id, p);
        if (active) setPhoto(p);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [id, has]);
  return photo;
}
