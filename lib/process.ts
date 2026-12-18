"use client";
import { callApi, type WaitInfo } from "./api";
import { CHUNK_SECONDS, compressRecording, type CompressProgress } from "./audio";
import { getAudioChunk, getMeeting, getSettings, saveAudioChunk, saveMeeting } from "./db";
import type { Meeting, Segment } from "./types";

type RawSeg = { start: number; end: number; text: string; noSpeech: number; logprob: number; compression: number };

const HALLUCINATIONS =
  /(onderskrif|ondertitel|subtitles|amara\.org|teksonderskrifte|dankie vir die kyk|thank you for watching|bedankt voor het kijken|ondertiteling)/i;

// Whisper sometimes invents text during silence or repeats itself; drop those bits.
function cleanSegments(raw: RawSeg[], offset: number): Segment[] {
  const out: Segment[] = [];
  for (const s of raw) {
    const text = s.text.trim();
    if (!text) continue;
    if (s.noSpeech > 0.6 && s.logprob < -0.7) continue;
    if (s.compression > 2.6) continue;
    if (HALLUCINATIONS.test(text) && text.length < 90) continue;
    const prev = out[out.length - 1];
    if (prev && prev.text === text) continue;
    out.push({ id: Math.random().toString(36).slice(2, 9), start: offset + s.start, end: offset + s.end, text });
  }
  return out;
}

export type Progress = {
  stage: "compress" | "transcribe" | "done";
  fraction: number;
  message: string;
  wait?: WaitInfo;
};

export async function compressAndStore(m: Meeting, file: File, onProgress: (p: Progress) => void, signal?: AbortSignal) {
  m.status = "compressing";
  m.fileName = file.name;
  await saveMeeting(m);
  const result = await compressRecording(
    file,
    (p: CompressProgress) =>
      onProgress({
        stage: "compress",
        fraction: p.fraction,
        message: p.phase === "loading" ? p.detail || "" : `Maak die opname kleiner… ${p.detail || ""}`,
      }),
    signal,
  );
  // A tiny leftover piece at the very end (< 1-2 seconds) only invites made-up text
  const blobs = result.blobs.filter((b, i) => i === 0 || b.size > 8000);
  const duration = result.duration;
  for (let i = 0; i < blobs.length; i++) await saveAudioChunk(m.id, i, blobs[i]);
  m.chunks = blobs.map((_, i) => ({
    index: i,
    start: i * CHUNK_SECONDS,
    duration: i === blobs.length - 1 ? Math.max(duration - i * CHUNK_SECONDS, 1) : CHUNK_SECONDS,
    done: false,
  }));
  m.segments = [];
  m.status = "transcribing";
  await saveMeeting(m);
}

// Save only the transcription fields so edits she makes meanwhile (title, date…) are kept.
async function saveProgress(m: Meeting) {
  const fresh = (await getMeeting(m.id)) || m;
  fresh.chunks = m.chunks;
  fresh.segments = m.segments;
  fresh.status = m.status;
  fresh.statusMessage = m.statusMessage;
  await saveMeeting(fresh);
}

// Transcribes every piece that isn't done yet. Safe to stop and resume later.
export async function transcribeRemaining(id: string, onProgress: (p: Progress) => void, signal?: AbortSignal) {
  const m = await getMeeting(id);
  if (!m) throw new Error("Vergadering nie gevind nie.");
  const settings = await getSettings();
  const vocab = settings.vocabulary.replace(/\s+/g, " ").trim().slice(0, 350);
  const total = m.chunks.length;

  for (const chunk of m.chunks) {
    if (chunk.done) continue;
    const doneCount = m.chunks.filter((c) => c.done).length;
    const base = `Transkribeer deel ${chunk.index + 1} van ${total}…`;
    onProgress({ stage: "transcribe", fraction: doneCount / total, message: base });

    const blob = await getAudioChunk(id, chunk.index);
    if (!blob) throw new Error(`Klankdeel ${chunk.index + 1} ontbreek. Laai die opname weer op.`);

    // Give Whisper the spelling of names/terms plus the end of the previous piece for continuity.
    const prevText = m.segments.filter((s) => s.start < chunk.start).slice(-4).map((s) => s.text).join(" ").slice(-250);
    const prompt = [`Kerkvergadering in Afrikaans.`, vocab, prevText].filter(Boolean).join(" ");

    const r = await callApi<{ segments: RawSeg[] }>(
      "/api/transcribe",
      () => {
        const fd = new FormData();
        fd.append("file", blob, `deel${chunk.index}.mp3`);
        fd.append("prompt", prompt);
        return { method: "POST", body: fd };
      },
      {
        signal,
        onWait: (w) =>
          onProgress({
            stage: "transcribe",
            fraction: doneCount / total,
            message: `${base} Wag ${w.seconds}s vir die gratis limiet…`,
            wait: w,
          }),
      },
    );

    const segs = cleanSegments(r.segments, chunk.start);
    m.segments = [...m.segments.filter((s) => s.start < chunk.start || s.start >= chunk.start + chunk.duration), ...segs].sort(
      (a, b) => a.start - b.start,
    );
    chunk.done = true;
    await saveProgress(m);
  }
  m.status = "transcribed";
  m.statusMessage = undefined;
  await saveProgress(m);
  onProgress({ stage: "done", fraction: 1, message: "Transkripsie klaar." });
  return m;
}
