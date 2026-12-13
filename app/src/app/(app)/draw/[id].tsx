import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Loading } from "@/components/Centered";
import { CrayonCanvas } from "@/components/CrayonCanvas";
import { Notice } from "@/components/Notice";
import { Question } from "@/components/Question";
import { Screen } from "@/components/Screen";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { copy } from "@/lib/copy";
import { countNumbers, CRAYONS, emptyDrawing, MAX_NUMBERS, SIZES } from "@/lib/crayon";
import { localDrawing } from "@/lib/localDrawing";
import { NEW_DIARY } from "@/lib/localWrite";
import { colors, font, radius, space } from "@/lib/theme";
import type { Drawing, DrawingStroke } from "@/lib/types";
import { userMessageFor } from "@/lib/userMessage";

/** 그림일기: 일기에 크레파스 그림을 붙인다. id가 "new"면 쓰는 중인 새 일기의 그림 (기기에만 두고 일기와 함께 저장) */
export default function DrawScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === NEW_DIARY;
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [seedWord, setSeedWord] = useState("");
  const [color, setColor] = useState<string>(CRAYONS[0].hex);
  const [size, setSize] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  async function load() {
    setLoadFailed(false);
    try {
      if (isNew) {
        setDrawing((await localDrawing.get(id)) ?? emptyDrawing());
        return;
      }
      const [saved, { diary }] = await Promise.all([localDrawing.get(id), api.getDiary(id)]);
      setSeedWord(diary.title ?? diary.seed_word);
      setDrawing(saved ?? diary.drawing ?? emptyDrawing());
    } catch {
      setLoadFailed(true);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function update(next: Drawing) {
    setDrawing(next);
    void localDrawing.set(id, next); // 획마다 기기에 보관
  }

  function addStroke(stroke: DrawingStroke) {
    if (!drawing) return;
    if (countNumbers(drawing) + stroke.p.length > MAX_NUMBERS) {
      setNotice(copy.drawFull);
      return;
    }
    setNotice(null);
    update({ ...drawing, strokes: [...drawing.strokes, stroke] });
  }

  async function save() {
    if (!drawing || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      if (isNew) {
        // 새 일기: 그림은 기기에 둔 채 쓰기 화면으로 돌아가고, 일기를 저장할 때 함께 저장된다
        await localDrawing.set(id, drawing);
        later();
        return;
      }
      await api.saveDrawing(id, drawing);
      await localDrawing.clear(id);
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: "/diaries/[id]", params: { id } });
    } catch (err) {
      setNotice(userMessageFor(err, copy.drawSaveFailed));
    } finally {
      setSaving(false);
    }
  }

  function later() {
    if (router.canGoBack()) router.back();
    else router.dismissTo("/");
  }

  if (loadFailed) {
    return (
      <Screen>
        <Question>{copy.drawQuestion}</Question>
        <Notice message={copy.loadFailed} actionLabel={copy.retry} onAction={() => void load()} />
      </Screen>
    );
  }
  if (!drawing) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const canUndo = drawing.strokes.length > 0;
  const sizeInfo = SIZES[size] ?? SIZES[1];

  return (
    <Screen padded={false}>
      <TopBar left={copy.drawLater} onLeft={later} title={copy.drawTitle} right={copy.saveShort} onRight={() => void save()} rightBusy={saving} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Question>{copy.drawQuestion}</Question>
        {seedWord ? <Text style={styles.seed}>{seedWord}</Text> : null}

        <CrayonCanvas drawing={drawing} color={color} width={sizeInfo.width} onStroke={addStroke} />

        <View style={styles.palette} accessibilityRole="radiogroup" accessibilityLabel="크레파스 색">
          {CRAYONS.map((c) => {
            const on = c.hex === color;
            return (
              <Pressable
                key={c.hex}
                accessibilityRole="radio"
                accessibilityLabel={`${c.label} 크레파스`}
                accessibilityState={{ checked: on }}
                onPress={() => setColor(c.hex)}
                style={styles.crayonHit}
              >
                <View style={[styles.crayon, { backgroundColor: c.hex, height: on ? 36 : 26 }, on && styles.crayonOn]} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.tools}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`굵기: ${sizeInfo.label}`}
            onPress={() => setSize((size + 1) % SIZES.length)}
            style={styles.tool}
          >
            <View style={{ width: sizeInfo.width, height: sizeInfo.width, borderRadius: sizeInfo.width / 2, backgroundColor: color }} />
            <Text style={styles.toolLabel}>{sizeInfo.label}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canUndo }}
            disabled={!canUndo}
            onPress={() => update({ ...drawing, strokes: drawing.strokes.slice(0, -1) })}
            style={[styles.tool, !canUndo && styles.off]}
          >
            <Text style={styles.toolLabel}>{copy.drawUndo}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canUndo }}
            disabled={!canUndo}
            onPress={() => update({ ...drawing, strokes: [] })}
            style={[styles.tool, !canUndo && styles.off]}
          >
            <Text style={styles.toolLabel}>{copy.drawClear}</Text>
          </Pressable>
        </View>

        <Text style={styles.hint}>{copy.drawHint}</Text>
        {notice ? <Notice message={notice} /> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.md },
  seed: { marginTop: -space.md, color: colors.subtle, fontSize: font.small },
  palette: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", minHeight: 44 },
  crayonHit: { width: 36, height: 44, alignItems: "center", justifyContent: "flex-end" },
  crayon: { width: 16, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  crayonOn: { borderWidth: 2, borderColor: colors.text },
  tools: { flexDirection: "row", gap: space.sm },
  tool: {
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.muted,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  toolLabel: { color: colors.text, fontSize: font.small, fontWeight: "600" },
  off: { opacity: 0.4 },
  hint: { color: colors.subtle, fontSize: font.small, lineHeight: 20 },
});
