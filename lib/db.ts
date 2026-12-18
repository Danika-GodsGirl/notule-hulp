"use client";
import { createStore, get, set, del, keys, getMany } from "idb-keyval";
import type { Meeting, Settings, Template } from "./types";
import { DEFAULT_TEMPLATES } from "./templates";

// Everything is stored in this browser only (IndexedDB). Nothing is kept on a server.
const store = typeof indexedDB !== "undefined" ? createStore("notule-hulp", "data") : undefined;

export async function askPersistentStorage() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {}
}

export async function listMeetings(): Promise<Meeting[]> {
  const all = (await keys(store)).filter((k) => typeof k === "string" && k.startsWith("m:")) as string[];
  const items = (await getMany(all, store)) as Meeting[];
  return items.filter(Boolean).sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt);
}

export const getMeeting = (id: string) => get<Meeting>(`m:${id}`, store);

export async function saveMeeting(m: Meeting) {
  m.updatedAt = Date.now();
  await set(`m:${m.id}`, m, store);
}

export async function deleteMeeting(id: string) {
  const all = (await keys(store)) as string[];
  await Promise.all(all.filter((k) => k === `m:${id}` || k.startsWith(`a:${id}:`)).map((k) => del(k, store)));
}

export const saveAudioChunk = (id: string, i: number, blob: Blob) => set(`a:${id}:${i}`, blob, store);
export const getAudioChunk = (id: string, i: number) => get<Blob>(`a:${id}:${i}`, store);

export async function getTemplates(): Promise<Template[]> {
  const t = await get<Template[]>("templates", store);
  return t && t.length ? t : DEFAULT_TEMPLATES;
}
export const saveTemplates = (t: Template[]) => set("templates", t, store);

const defaultSettings: Settings = { congregation: "", secretary: "", vocabulary: "" };
export async function getSettings(): Promise<Settings> {
  return { ...defaultSettings, ...((await get<Settings>("settings", store)) || {}) };
}
export const saveSettings = (s: Settings) => set("settings", s, store);

// Backup of everything except the audio, so work can be moved to another computer.
export async function exportBackup() {
  return {
    app: "notule-hulp",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    templates: await getTemplates(),
    meetings: await listMeetings(),
  };
}

export async function importBackup(data: { app?: string; settings?: Settings; templates?: Template[]; meetings?: Meeting[] }) {
  if (data.app !== "notule-hulp") throw new Error("Dit is nie 'n Notule-Hulp rugsteun nie.");
  if (data.settings) await saveSettings(data.settings);
  if (data.templates?.length) await saveTemplates(data.templates);
  for (const m of data.meetings || []) await set(`m:${m.id}`, m, store);
  return (data.meetings || []).length;
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
