"use client";
import { createStore, get, set, del, keys, getMany } from "idb-keyval";
import type { Advert, Church, Couple, DateLine, Kerkblad, Meeting, Member, PersonLine, Poster, Settings, Stats, Template } from "./types";
import { DEFAULT_TEMPLATES } from "./templates";

// Everything is stored in this browser only (IndexedDB). Nothing personal is kept on a server.
const store = typeof indexedDB !== "undefined" ? createStore("notule-hulp", "data") : undefined;

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export async function askPersistentStorage() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {}
}

async function listPrefix<T>(prefix: string): Promise<T[]> {
  const all = (await keys(store)).filter((k) => typeof k === "string" && k.startsWith(prefix)) as string[];
  return ((await getMany(all, store)) as T[]).filter(Boolean);
}

// ---------- Meetings ----------
export async function listMeetings(): Promise<Meeting[]> {
  const items = await listPrefix<Meeting>("m:");
  return items.sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt);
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

// ---------- Templates & settings ----------
export async function getTemplates(): Promise<Template[]> {
  const t = await get<Template[]>("templates2", store);
  return t && t.length ? t : DEFAULT_TEMPLATES;
}
export const saveTemplates = (t: Template[]) => set("templates2", t, store);

const defaultSettings: Settings = { congregation: "El-Flora", secretary: "Bernice Stevens", vocabulary: "" };
export async function getSettings(): Promise<Settings> {
  return { ...defaultSettings, ...((await get<Settings>("settings", store)) || {}) };
}
export const saveSettings = (s: Settings) => set("settings", s, store);

export const DEFAULT_CHURCH: Church = {
  name: "El - Flora Hervormde Gemeente",
  coverTitle: "El - Flora\nHervormde\nGemeente",
  minister: "Dr Gerhard Nel",
  ministerPhone: "0828235074",
  scribe: "Christelle Pretorius",
  scribePhone: "0613615622",
  officeName: "Bernice Stevens",
  officeEmail: "elflora@nhk.co.za",
  officePhone: "0825880010",
  address: "Hv Frere & Anstruther St Discovery",
  vision:
    "Ons gemeente, is kerk van Jesus Christus waarin almal die liefde van Jesus ervaar en dit as 'n liefdevolle familie teenoor mekaar en op ander sigbare wyse uitdra.",
  mission: "Groei in die geloof",
  bankAccountName: "ELFLORA",
  bankName: "ABSA",
  bankAccount: "4053932070",
  bankBranch: "632005",
  bankNote: "Kaartmasjien is beskikbaar vir betalings",
  youtube: "@NHKEl-FloraMedia",
  statsPeriodStart: "JUN 26",
  statsSince: "2026-06-01",
};
export async function getChurch(): Promise<Church> {
  return { ...DEFAULT_CHURCH, ...((await get<Church>("church", store)) || {}) };
}
export const saveChurch = (c: Church) => set("church", c, store);

// ---------- YouTube link (refresh token from the channel owner's Google sign-in; stays on this computer) ----------
export const getYouTubeToken = async () => (await get<string>("ytToken", store)) || "";
export const saveYouTubeToken = (t: string) => (t ? set("ytToken", t, store) : del("ytToken", store));

// ---------- Members ----------
export const getMembers = async () => (await get<Member[]>("members", store)) || [];
export const saveMembers = (m: Member[]) => set("members", m, store);
export const getCouples = async () => (await get<Couple[]>("couples", store)) || [];
export const saveCouples = (c: Couple[]) => set("couples", c, store);

// ---------- Kerkblad ----------
export async function listKerkblaaie(): Promise<Kerkblad[]> {
  return (await listPrefix<Kerkblad>("k:")).sort((a, b) => b.date.localeCompare(a.date));
}
export const getKerkblad = (id: string) => get<Kerkblad>(`k:${id}`, store);
export async function saveKerkblad(k: Kerkblad) {
  k.updatedAt = Date.now();
  await set(`k:${k.id}`, k, store);
}
export const deleteKerkblad = (id: string) => del(`k:${id}`, store);

// Lists that carry over from week to week
export const getPrayerList = async () => (await get<PersonLine[]>("prayer", store)) || [];
export const savePrayerList = (p: PersonLine[]) => set("prayer", p, store);
export const getDatesList = async () => (await get<DateLine[]>("dates", store)) || [];
export const saveDatesList = (d: DateLine[]) => set("dates", d, store);
export const getStatsHistory = async () => (await get<{ date: string; stats: Stats }[]>("statsHistory", store)) || [];
export const saveStatsHistory = (h: { date: string; stats: Stats }[]) => set("statsHistory", h, store);

// ---------- Adverts ----------
export const BUILT_IN_ADS: Advert[] = [
  { id: "koekies", name: "Lekker eet koekies (Helen)", src: "/kerkblad/advertensie-koekies.jpg", builtIn: true },
  { id: "badgers", name: "Badgers Karate Academy", src: "/kerkblad/advertensie-badgers.jpg", builtIn: true },
  { id: "aloe", name: "Aloe Ferox (Karen Nel)", src: "/kerkblad/advertensie-aloe-ferox.jpg", builtIn: true },
  { id: "delta", name: "Delta Refrigeration / Rainbow Projects", src: "/kerkblad/advertensie-delta-rainbow.jpg", builtIn: true },
];
export async function getAdverts(): Promise<Advert[]> {
  const own = (await get<Advert[]>("adverts", store)) || [];
  const hidden = (await get<string[]>("hiddenAds", store)) || [];
  return [...BUILT_IN_ADS.filter((a) => !hidden.includes(a.id)), ...own];
}
export async function addAdvert(a: Advert) {
  const own = (await get<Advert[]>("adverts", store)) || [];
  await set("adverts", [...own, a], store);
}
export async function removeAdvert(id: string) {
  const own = (await get<Advert[]>("adverts", store)) || [];
  if (BUILT_IN_ADS.some((a) => a.id === id)) {
    const hidden = (await get<string[]>("hiddenAds", store)) || [];
    await set("hiddenAds", [...hidden, id], store);
  } else await set("adverts", own.filter((a) => a.id !== id), store);
}

// ---------- Posters ----------
export const listPosters = () => listPrefix<Poster>("p:").then((p) => p.sort((a, b) => b.createdAt - a.createdAt));
export const savePoster = (p: Poster) => set(`p:${p.id}`, p, store);
export const deletePoster = (id: string) => del(`p:${id}`, store);

// ---------- Backup ----------
export async function exportBackup() {
  return {
    app: "notule-hulp",
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    church: await getChurch(),
    templates: await getTemplates(),
    meetings: await listMeetings(),
    members: await getMembers(),
    couples: await getCouples(),
    kerkblaaie: await listKerkblaaie(),
    prayer: await getPrayerList(),
    dates: await getDatesList(),
    statsHistory: await getStatsHistory(),
    adverts: (await get<Advert[]>("adverts", store)) || [],
    posters: await listPosters(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function importBackup(data: any) {
  if (data?.app !== "notule-hulp") throw new Error("Dit is nie 'n Notule-Hulp rugsteun nie.");
  if (data.settings) await saveSettings(data.settings);
  if (data.church) await saveChurch(data.church);
  if (data.templates?.length && data.templates[0].docTitle) await saveTemplates(data.templates);
  for (const m of data.meetings || []) await set(`m:${m.id}`, m, store);
  if (data.members) await saveMembers(data.members);
  if (data.couples) await saveCouples(data.couples);
  for (const k of data.kerkblaaie || []) await set(`k:${k.id}`, k, store);
  if (data.prayer) await savePrayerList(data.prayer);
  if (data.dates) await saveDatesList(data.dates);
  if (data.statsHistory) await saveStatsHistory(data.statsHistory);
  if (data.adverts) await set("adverts", data.adverts, store);
  for (const p of data.posters || []) await set(`p:${p.id}`, p, store);
  return (data.meetings || []).length;
}
