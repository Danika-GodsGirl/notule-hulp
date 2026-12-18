"use client";
import { useSyncExternalStore } from "react";
import { getMeeting, getSettings, getTemplates, saveMeeting } from "./db";
import { generateNotule } from "./notule";
import { compressAndStore, transcribeRemaining } from "./process";
import type { Meeting } from "./types";

// Long-running work keeps going while she moves around inside the app.
export type Job = {
  kind: "transcribe" | "notule";
  message: string;
  fraction: number;
  waiting?: number; // seconds left in a free-tier wait
  error?: string;
  running: boolean;
  abort?: AbortController;
};

const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();
let version = 0;
const emit = () => {
  version++;
  listeners.forEach((l) => l());
};

function update(id: string, patch: Partial<Job>) {
  const cur = jobs.get(id);
  if (!cur) return;
  jobs.set(id, { ...cur, ...patch });
  emit();
}

let countdown: ReturnType<typeof setInterval> | undefined;
function startCountdown() {
  if (countdown) return;
  countdown = setInterval(() => {
    let any = false;
    for (const [id, j] of jobs) {
      if (j.waiting && j.waiting > 0) {
        any = true;
        jobs.set(id, { ...j, waiting: j.waiting - 1 });
      }
    }
    if (any) emit();
  }, 1000);
}

export function useJob(id: string | undefined) {
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => 0,
  );
  return id ? jobs.get(id) : undefined;
}

export const anyJobRunning = () => Array.from(jobs.values()).some((j) => j.running);

let wakeLock: { release: () => Promise<void> } | null = null;
async function keepAwake(on: boolean) {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    if (on && !wakeLock && nav.wakeLock) wakeLock = await nav.wakeLock.request("screen");
    if (!on && wakeLock && !anyJobRunning()) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

function friendly(e: unknown) {
  const err = e as Error;
  if (err?.name === "AbortError") return "Gestop. Druk 'Gaan voort' om verder te gaan.";
  return err?.message || "Iets het verkeerd geloop.";
}

export async function runTranscription(m: Meeting, file?: File) {
  const id = m.id;
  if (jobs.get(id)?.running) return;
  const abort = new AbortController();
  jobs.set(id, { kind: "transcribe", message: "Begin…", fraction: 0, running: true, abort });
  emit();
  startCountdown();
  keepAwake(true);
  try {
    if (file) {
      await compressAndStore(m, file, (p) => update(id, { message: p.message, fraction: p.fraction * 0.35, waiting: 0 }), abort.signal);
    }
    await transcribeRemaining(
      id,
      (p) => update(id, { message: p.message, fraction: 0.35 + p.fraction * 0.65, waiting: p.wait?.seconds || 0 }),
      abort.signal,
    );
    jobs.delete(id);
    emit();
    // Go straight on to the minutes
    const fresh = await getMeeting(id);
    if (fresh) await runNotule(id);
  } catch (e) {
    const cur = await getMeeting(id);
    if (cur) {
      cur.status = cur.chunks.length ? "transcribing" : "error";
      cur.statusMessage = friendly(e);
      await saveMeeting(cur);
    }
    update(id, { running: false, error: friendly(e), waiting: 0 });
  } finally {
    keepAwake(false);
  }
}

export async function runNotule(id: string) {
  if (jobs.get(id)?.running) return;
  const abort = new AbortController();
  jobs.set(id, { kind: "notule", message: "Begin met die notule…", fraction: 0, running: true, abort });
  emit();
  startCountdown();
  keepAwake(true);
  try {
    const m = await getMeeting(id);
    if (!m) throw new Error("Vergadering nie gevind nie.");
    const templates = await getTemplates();
    const t = templates.find((x) => x.id === m.templateId) || templates[0];
    const settings = await getSettings();
    m.status = "generating";
    await saveMeeting(m);
    const { html, actions } = await generateNotule(
      m,
      t,
      settings,
      (message, fraction, wait) => update(id, { message, fraction, waiting: wait?.seconds || 0 }),
      abort.signal,
    );
    const fresh = (await getMeeting(id))!;
    fresh.notuleHtml = html;
    fresh.actions = actions;
    fresh.notuleGeneratedAt = Date.now();
    fresh.status = "ready";
    fresh.statusMessage = undefined;
    await saveMeeting(fresh);
    jobs.delete(id);
    emit();
  } catch (e) {
    const cur = await getMeeting(id);
    if (cur) {
      cur.status = cur.notuleHtml ? "ready" : "transcribed";
      cur.statusMessage = friendly(e);
      await saveMeeting(cur);
    }
    update(id, { running: false, error: friendly(e), waiting: 0 });
  } finally {
    keepAwake(false);
  }
}

export function stopJob(id: string) {
  jobs.get(id)?.abort?.abort();
}

export function clearJob(id: string) {
  jobs.delete(id);
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (anyJobRunning()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}
