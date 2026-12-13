import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading } from "@/components/Centered";
import { CrayonDrawing } from "@/components/CrayonDrawing";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { ChipRow, MoodPicker } from "@/components/MoodPicker";
import { Notice } from "@/components/Notice";
import { Toolbar, TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { dayWithWeekday, diaryDay, today } from "@/lib/day";
import { localDrawing } from "@/lib/localDrawing";
import { localWrite, NEW_DIARY, type WriteDraft } from "@/lib/localWrite";
import { photoCache, pickPhoto } from "@/lib/photos";
import { colors } from "@/lib/theme";
import { WEATHERS, type Drawing } from "@/lib/types";
import { userMessageFor } from "@/lib/userMessage";

const web = Platform.OS === "web" ? { outlineWidth: 0 } : null;

/** 일기 쓰기 / 고치기. 사용자가 직접 쓰는 화면이라 AI는 관여하지 않는다. */
export default function WriteScreen() {
  const params = useLocalSearchParams<{ id?: string; day?: string }>();
  const editing = params.id ?? null;
  const key = editing ?? NEW_DIARY;
  const [form, setForm] = useState<WriteDraft | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [panel, setPanel] = useState<"weather" | "place" | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const local = await localWrite.get(key);
      if (editing) {
        const [{ diary }, photo] = await Promise.all([api.getDiary(editing), api.getPhoto(editing).catch(() => ({ photo: null }))]);
        setDrawing(diary.drawing);
        const server: WriteDraft = {
          title: diary.title ?? "",
          content: diary.content,
          mood: diary.mood,
          weather: diary.weather,
          place: diary.place ?? "",
          day: diaryDay(diary),
          photo: photo.photo,
        };
        setForm(local ?? server);
        if (local && local.photo !== photo.photo) setPhotoChanged(true);
      } else {
        const day = typeof params.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : null;
        setForm(local ? { ...local, day: day ?? local.day } : { title: "", content: "", mood: null, weather: null, place: "", day: day ?? today(), photo: null });
      }
      loaded.current = true;
    } catch {
      setLoadFailed(true);
    }
  }, [editing, key, params.day]);

  useEffect(() => {
    void load();
  }, [load]);

  // 새 일기의 그림: 그림 화면에서 돌아올 때마다 기기에 있는 그림을 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      if (!editing) void localDrawing.get(NEW_DIARY).then(setDrawing);
      else if (loaded.current) void api.getDiary(editing).then(({ diary }) => setDrawing(diary.drawing)).catch(() => undefined);
    }, [editing]),
  );

  function change(patch: Partial<WriteDraft>) {
    if (!form) return;
    const next = { ...form, ...patch };
    setForm(next);
    setSaved(false);
    void localWrite.set(key, next).then(setSaved); // 쓸 때마다 기기에 보관 (원칙 3)
  }

  async function addPhoto() {
    setNotice(null);
    try {
      const photo = await pickPhoto();
      if (photo) {
        change({ photo });
        setPhotoChanged(true);
      }
    } catch {
      setNotice(copy.photoFailed);
    }
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  async function save() {
    if (!form || saving) return;
    if (!form.content.trim()) {
      setNotice(copy.bodyNeeded);
      return;
    }
    setSaving(true);
    setNotice(null);
    const fields = {
      title: form.title.trim() || null,
      content: form.content,
      mood: form.mood,
      weather: form.weather,
      place: form.place.trim() || null,
      day: form.day,
    };
    try {
      if (editing) {
        await api.updateDiary(editing, fields);
        if (photoChanged) {
          if (form.photo) await api.savePhoto(editing, form.photo);
          else await api.deletePhoto(editing);
          photoCache.set(editing, form.photo);
        }
        await localWrite.clear(key);
        close();
      } else {
        const { diary } = await api.createDiary({ ...fields, drawing: drawing?.strokes.length ? drawing : null, photo: form.photo });
        photoCache.set(diary.id, form.photo);
        await Promise.all([localWrite.clear(NEW_DIARY), localDrawing.clear(NEW_DIARY)]);
        router.replace({ pathname: "/diaries/[id]", params: { id: diary.id } });
      }
    } catch (err) {
      setNotice(userMessageFor(err, copy.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  if (loadFailed) {
    return (
      <SafeAreaView style={styles.safe}>
        <TopBar left={copy.cancel} onLeft={close} title={copy.newDiary} />
        <View style={styles.pad}>
          <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={() => void load()} />
        </View>
      </SafeAreaView>
    );
  }
  if (!form) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.inner}>
          <TopBar left={copy.cancel} onLeft={close} title={dayWithWeekday(form.day)} right={copy.saveShort} onRight={() => void save()} rightBusy={saving} />
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <MoodPicker value={form.mood} onChange={(mood) => change({ mood })} />
            <TextInput
              value={form.title}
              onChangeText={(title) => change({ title })}
              placeholder={copy.titlePlaceholder}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={copy.titlePlaceholder}
              maxLength={60}
              style={[styles.title, web]}
            />
            <TextInput
              value={form.content}
              onChangeText={(content) => change({ content })}
              placeholder={copy.bodyPlaceholder}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="본문"
              multiline
              maxLength={10000}
              textAlignVertical="top"
              style={[styles.body, web]}
            />
            {form.weather || form.place ? (
              <View style={styles.tags}>
                {form.weather ? <Text style={styles.tag}>{form.weather}</Text> : null}
                {form.place.trim() ? <Text style={styles.tag}>{form.place.trim()}</Text> : null}
              </View>
            ) : null}
            {drawing && drawing.strokes.length ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.drawEdit}
                onPress={() => router.push({ pathname: "/draw/[id]", params: { id: editing ?? NEW_DIARY } })}
                style={styles.drawing}
              >
                <CrayonDrawing drawing={drawing} accessibilityLabel={copy.drawTitle} />
              </Pressable>
            ) : null}
            {form.photo ? (
              <View style={styles.photoBox}>
                <Image source={{ uri: form.photo }} style={styles.photo} resizeMode="cover" accessibilityLabel={copy.photo} />
                <View style={styles.photoX}>
                  <IconButton icon="close" label={copy.removePhoto} tone="glass" size={36} onPress={() => { change({ photo: null }); setPhotoChanged(true); }} />
                </View>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => void addPhoto()} style={({ pressed }) => [styles.addPhoto, pressed && styles.pressed]}>
                <Icon name="photo" size={24} color="#555555" strokeWidth={1.8} />
                <Text style={styles.addPhotoText}>{copy.addPhoto}</Text>
              </Pressable>
            )}
            {notice ? <Notice message={notice} /> : null}
          </ScrollView>
          {panel === "weather" ? (
            <View style={styles.panel}>
              <ChipRow items={WEATHERS} value={form.weather} label={copy.weather} onChange={(weather) => change({ weather })} />
            </View>
          ) : null}
          {panel === "place" ? (
            <View style={styles.panel}>
              <TextInput
                value={form.place}
                onChangeText={(place) => change({ place })}
                placeholder={copy.placePlaceholder}
                placeholderTextColor={colors.placeholder}
                accessibilityLabel={copy.place}
                maxLength={40}
                autoFocus
                style={[styles.placeInput, web]}
              />
            </View>
          ) : null}
          <Toolbar>
            <IconButton icon="photo" label={copy.photo} tone="plain" onPress={() => void addPhoto()} />
            <IconButton icon="pencil" label={copy.drawTitle} tone="plain" onPress={() => router.push({ pathname: "/draw/[id]", params: { id: editing ?? NEW_DIARY } })} />
            <IconButton icon="sun" label={copy.weather} tone={panel === "weather" ? "soft" : "plain"} pressed={panel === "weather"} onPress={() => setPanel(panel === "weather" ? null : "weather")} />
            <IconButton icon="pin" label={copy.place} tone={panel === "place" ? "soft" : "plain"} pressed={panel === "place"} onPress={() => setPanel(panel === "place" ? null : "place")} />
            <Text style={styles.autosave}>{saved ? copy.autoSaved : ""}</Text>
          </Toolbar>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  inner: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center" },
  pad: { padding: 24 },
  scroll: { paddingTop: 16, paddingHorizontal: 24, paddingBottom: 24, gap: 22 },
  title: { fontSize: 26, fontWeight: "700", letterSpacing: -0.8, color: colors.text, padding: 0 },
  body: { minHeight: 220, fontSize: 16, lineHeight: 29, color: colors.body, padding: 0 },
  tags: { flexDirection: "row", gap: 6 },
  tag: { height: 28, lineHeight: 28, paddingHorizontal: 12, borderRadius: 14, overflow: "hidden", backgroundColor: colors.muted, fontSize: 12, fontWeight: "500", color: "#333333" },
  drawing: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper, overflow: "hidden", aspectRatio: 342 / 280 },
  photoBox: { borderRadius: 16, overflow: "hidden" },
  photo: { width: "100%", aspectRatio: 4 / 3, backgroundColor: "#E6E6E4" },
  photoX: { position: "absolute", top: 8, right: 8 },
  addPhoto: { height: 120, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed, backgroundColor: colors.paper, alignItems: "center", justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.7 },
  addPhotoText: { fontSize: 14, color: "#555555" },
  panel: { paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#EFEFEE" },
  placeInput: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.muted, fontSize: 15, color: colors.text },
  autosave: { marginLeft: "auto", fontSize: 12, color: colors.subtle },
});
