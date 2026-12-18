"use client";
import { getChurch, getCouples, getDatesList, getMembers, getPrayerList, getStatsHistory, getYouTubeToken, listKerkblaaie, newId, saveStatsHistory } from "./db";
import { DAYS, MONTHS, MONTHS_SHORT, parseIso } from "./dates";
import { anniversariesForWeek, birthdaysForWeek } from "./members";
import type { Kerkblad, LiturgyLine, Stats } from "./types";

export const EMPTY_STATS: Stats = { totalViews: "", shares: "", saViewers: "", subscribers: "", saPct: "98%", usaPct: "2%" };

const L = (label: string, value = "", long = false): LiturgyLine => ({ id: newId(), label, value, long });

// The order of service as on the kerkblad of 13 December 2026
export const DEFAULT_LITURGY = (): LiturgyLine[] => [
  L("Verwelkoming en afkondiginge"),
  L("Stilgebed"),
  L("Voorafsang"),
  L("Votum", "", true),
  L("Seëngroet", "Genade en vrede van ons Here Jesus Christus!", true),
  L("Lofsang"),
  L("Orde", "4"),
  L("Wet"),
  L("Geloofsbelydenis"),
  L("Gebed"),
  L("Skriflesing", ""),
  L("Prediking"),
  L("Gebed"),
  L("Slotsang"),
  L("Seënbede", "", true),
  L("Wegsendingslied"),
  L('Sing "Amen!" uit Lied 314.'),
];

export const DEFAULT_DATES = () => [
  { id: newId(), what: "Erediens Dr Gerhard Nel", when: "Sondag", time: "10h00" },
  { id: newId(), what: "Bybelstudie", when: "Elke Dinsdag", time: "10h00" },
];

export function liturgyTitle(sunday: string) {
  const d = parseIso(sunday);
  return `Liturgie\n${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function statsPeriod(start: string, sunday: string) {
  const d = parseIso(sunday);
  return `(${start} – ${MONTHS_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(2)})`;
}

export type YouTubeStats = {
  linked: boolean;
  title?: string;
  views?: number;
  subscribers?: number;
  shares?: number;
  saViews?: number;
  saPct?: number;
  usaPct?: number;
};

export async function fetchYouTube(handle: string, since: string): Promise<YouTubeStats | { error: string }> {
  try {
    const r = await fetch("/api/youtube", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: await getYouTubeToken(), since, handle }),
    });
    const d = await r.json();
    if (d.error) return { error: d.error };
    return d;
  } catch {
    return { error: "Kon nie YouTube bereik nie." };
  }
}

export function youTubeError(e: string) {
  if (e === "notlinked") return "Die YouTube-kanaal is nog nie gekoppel nie. Koppel dit een keer onder Instellings → YouTube.";
  if (e === "relink") return "Die YouTube-koppeling het verval. Koppel dit weer onder Instellings → YouTube.";
  return e;
}

// Put the YouTube figures into "HUIDIGE".
export function applyYouTube(cur: Stats, yt: YouTubeStats): Stats {
  const n = (x?: number) => (x === undefined ? undefined : String(x));
  const next = { ...cur };
  if (yt.views !== undefined) next.totalViews = n(yt.views)!;
  if (yt.subscribers !== undefined) next.subscribers = n(yt.subscribers)!;
  if (yt.linked) {
    if (yt.shares !== undefined) next.shares = n(yt.shares)!;
    if (yt.saViews !== undefined) next.saViewers = n(yt.saViews)!;
    if (yt.saPct !== undefined) next.saPct = `${yt.saPct}%`;
    if (yt.usaPct !== undefined) next.usaPct = `${yt.usaPct}%`;
  } else if (yt.views !== undefined) next.saViewers = n(yt.views)!;
  return next;
}

export async function createKerkblad(sunday: string): Promise<Kerkblad> {
  const [all, church, members, couples, prayer, dates, history] = await Promise.all([
    listKerkblaaie(),
    getChurch(),
    getMembers(),
    getCouples(),
    getPrayerList(),
    getDatesList(),
    getStatsHistory(),
  ]);
  const prev = all.filter((k) => k.date < sunday).sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastStats = prev?.statsCur || history[history.length - 1]?.stats || EMPTY_STATS;

  const k: Kerkblad = {
    id: newId(),
    date: sunday,
    coverImage: prev?.coverImage || "/kerkblad/voorblad.jpg",
    liturgyTitle: liturgyTitle(sunday),
    liturgy: prev ? prev.liturgy.map((l) => ({ ...l, id: newId() })) : DEFAULT_LITURGY(),
    prayer: (prev?.prayer || prayer).map((p) => ({ ...p, id: newId() })),
    birthdays: birthdaysForWeek(members, sunday),
    anniversaries: anniversariesForWeek(couples, sunday),
    statsPrev: { ...lastStats },
    statsCur: { ...lastStats },
    statsPeriod: statsPeriod(church.statsPeriodStart, sunday),
    dates: (prev?.dates || (dates.length ? dates : DEFAULT_DATES())).filter((d) => !d.until || d.until >= sunday).map((d) => ({ ...d, id: newId() })),
    page3Extra: "",
    adIds: prev?.adIds || ["koekies", "badgers", "aloe", "delta"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const yt = await fetchYouTube(church.youtube, church.statsSince);
  if (!("error" in yt)) {
    k.statsCur = applyYouTube(k.statsCur, yt);
    await saveStatsHistory([...history.filter((h) => h.date !== sunday), { date: sunday, stats: k.statsCur }].slice(-60));
  }
  return k;
}
