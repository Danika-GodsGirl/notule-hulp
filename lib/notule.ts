"use client";
import { chat, type WaitInfo } from "./api";
import { fmt } from "./audio";
import { longDate } from "./dates";
import { newId } from "./db";
import type { ActionItem, Meeting, Settings, Template } from "./types";

// Groq's free tier allows about 8 000 tokens a minute, so a long transcript is read in parts:
// first short notes per part, then one pass that writes the minutes from those notes.
const PART_CHARS = 11_000;

const AFRIKAANS =
  "Write ONLY in South African Afrikaans (Suid-Afrikaanse Afrikaans). Never use Dutch words or spelling (e.g. never 'het is', 'de', 'een', 'niet', 'zijn', 'worden', 'vergadering werd'), and never English.";

function splitParts(m: Meeting) {
  const parts: string[] = [];
  let cur = "";
  for (const s of m.segments) {
    const line = `[${fmt(s.start)}] ${s.text}\n`;
    if (cur.length + line.length > PART_CHARS && cur) {
      parts.push(cur);
      cur = "";
    }
    cur += line;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

const NOTES_SYSTEM = `You help the church office of the Nederduitsch Hervormde Kerk van Afrika (NHKA), gemeente El-Flora, prepare meeting minutes (notules).
You receive one part of an automatic Afrikaans transcript of a meeting. It contains speech-recognition errors; interpret sensibly.
${AFRIKAANS}
Extract ONLY what matters for formal minutes, as compact lines with these labels:
SAAK: <topic>
BESPREKING: <2-4 sentence summary with all amounts, dates, names and numbers mentioned>
VOORSTEL: <proposal and by whom, only if said>
BESLUIT: <decision>
AKSIE: <task> – <who> – <when>
Also note: opening prayer, approval of previous minutes, date of next meeting, closing.
Never invent names, figures or decisions. Mark doubtful words with [?]. Ignore small talk. Maximum 400 words.`;

type NotuleJson = {
  opening?: string[];
  nextMeeting?: string;
  items?: { title: string; actionBy?: string; paragraphs?: string[]; points?: { label: string; text: string }[] }[];
  closing?: string[];
  actions?: { topic: string; rows: { action: string; who: string; when: string }[] }[];
};

export async function generateNotule(
  m: Meeting,
  t: Template,
  _s: Settings,
  onProgress: (message: string, fraction: number, wait?: WaitInfo) => void,
  signal?: AbortSignal,
): Promise<{ html: string; actions: ActionItem[] }> {
  const parts = splitParts(m);
  if (!parts.length) throw new Error("Die transkripsie is leeg.");
  const notes: string[] = [];
  const steps = parts.length + 1;

  for (let i = 0; i < parts.length; i++) {
    const msg = `Lees deel ${i + 1} van ${parts.length} van die vergadering…`;
    onProgress(msg, i / steps);
    const n = await chat(
      [
        { role: "system", content: NOTES_SYSTEM },
        { role: "user", content: `Deel ${i + 1} van ${parts.length} van die transkripsie:\n\n${parts[i]}` },
      ],
      1000,
      { signal, onWait: (w) => onProgress(`${msg} Wag ${w.seconds}s vir die gratis limiet…`, i / steps, w) },
    );
    notes.push(`--- Deel ${i + 1} ---\n${n}`);
  }

  // Very long meetings: shorten the notes in groups so the final request fits the free limit.
  let round = 0;
  while (notes.join("\n\n").length > 11_000 && notes.length > 1 && round < 4) {
    round++;
    const merged: string[] = [];
    for (let i = 0; i < notes.length; i += 3) {
      const msg = "Som lang vergadering verder op…";
      onProgress(msg, parts.length / steps);
      merged.push(
        await chat(
          [
            { role: "system", content: NOTES_SYSTEM.replace("Maximum 400 words.", "Maximum 450 words.") },
            { role: "user", content: `Combine and shorten these notes, keep every decision, proposal, action, name, amount and date:\n\n${notes.slice(i, i + 3).join("\n\n")}` },
          ],
          1100,
          { signal, onWait: (w) => onProgress(`${msg} Wag ${w.seconds}s…`, parts.length / steps, w) },
        ),
      );
    }
    notes.splice(0, notes.length, ...merged);
  }

  const sections = t.sections.map((sec, i) => `${i + 1}. ${sec.title}${sec.actionBy ? ` (AKSIE DEUR: ${sec.actionBy})` : ""} – ${sec.guidance}`).join("\n");
  const system = `You write formal minutes (notules) for the ${t.name} of the NHKA gemeente El-Flora.
${AFRIKAANS}
House style:
${t.style}

Return ONE JSON object, nothing else, in exactly this shape:
{
 "opening": ["Die voorsitter het die lede hartlik verwelkom en die vergadering met gebed geopen.", "Die notule van die vergadering wat op … gehou is, is … goedgekeur."],
 "nextMeeting": "Dinsdag, 8 Desember 2026: 12:30–14:00"  (or "" if not mentioned),
 "items": [ { "title": "FINANSIËLE STATE", "actionBy": "KASSIER", "paragraphs": ["…", "…"], "points": [ {"label": "Pastorie – slaapkamerdeur", "text": "…"} ] } ],
 "closing": ["Die vergadering is met gebed afgesluit. Die datum van die volgende vergadering sal … wees."],
 "actions": [ { "topic": "MANIE JACKSON-AAND", "rows": [ {"action": "Verseker dat …", "who": "Kassier", "when": "Voor volgende vergadering"} ] } ]
}
Rules:
- "items" follow the standing agenda below in that order, then add extra items for other matters that were discussed (before ALGEMEEN/ANDER SAKE). Titles in CAPITALS without numbers. Do NOT add an AFSLUITING item (closing goes in "closing").
- Keep a standing item even if nothing was said: paragraphs ["Geen verdere besprekingspunte is onder hierdie item aangemeld nie."].
- "points" is only for an item that lists several separate matters (e.g. repairs); otherwise [].
- "actions": group every follow-up task under a short topic in CAPITALS; "who" and "when" short as said ("So spoedig moontlik", "Voor volgende vergadering").
- Use proper Afrikaans characters (ë, ê, ’n).

STANDING AGENDA:
${sections}`;

  const details = [
    `Vergadering: ${t.name}`,
    `Datum: ${longDate(m.date) || "onbekend"}, tyd: ${m.time || "onbekend"}, plek: ${m.place || "onbekend"}`,
    m.present && `Teenwoordig: ${m.present.replace(/\n/g, ", ")}`,
    m.apologies && `Verskonings: ${m.apologies}`,
    m.extraNotes && `Opmerkings van die skriba: ${m.extraNotes}`,
  ]
    .filter(Boolean)
    .join("\n");

  const finalMsg = "Skryf die notule in die El-Flora uitleg…";
  onProgress(finalMsg, parts.length / steps);
  const raw = await chat(
    [
      { role: "system", content: system },
      { role: "user", content: `MEETING DETAILS:\n${details}\n\nNOTES FROM THE RECORDING (in order):\n${notes.join("\n\n")}\n\nWrite the JSON now.` },
    ],
    3500,
    { signal, json: true, onWait: (w) => onProgress(`${finalMsg} Wag ${w.seconds}s vir die gratis limiet…`, parts.length / steps, w) },
  );

  const data = parseJson(raw);
  onProgress("Klaar", 1);
  return buildNotule(m, t, data);
}

function parseJson(raw: string): NotuleJson {
  const s = raw.replace(/^```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("Die notule kon nie gelees word nie. Druk 'Maak notule oor' om weer te probeer.");
  }
}

export function esc(s: string) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

export function buildNotule(m: Meeting, t: Template, d: NotuleJson): { html: string; actions: ActionItem[] } {
  const present = (m.present || t.defaultPresent).split(/\n|,/).map((x) => x.trim()).filter(Boolean);
  const h: string[] = [];
  h.push(`<h1>${esc(t.docTitle)}</h1>`);
  h.push(`<p><strong>Datum:</strong> ${esc(longDate(m.date))}</p>`);
  h.push(`<p><strong>Tyd:</strong> ${esc(m.time)}</p>`);
  h.push(`<p><strong>Plek:</strong> ${esc(m.place)}</p>`);
  h.push(`<p><strong>TEENWOORDIG:</strong></p>`);
  h.push(`<ul>${present.map((p) => `<li><p>${esc(p)}</p></li>`).join("")}</ul>`);
  h.push(`<p><strong>VERSKONINGS:</strong> ${esc(m.apologies || "Geen")}</p>`);
  h.push(`<h2>VERLOOP VAN VERGADERING</h2>`);
  for (const p of d.opening || []) h.push(`<p>${esc(p)}</p>`);
  if (d.nextMeeting) {
    h.push(`<p><strong>Die volgende vergadering is bevestig:</strong></p>`);
    h.push(`<p>${esc(d.nextMeeting)}</p>`);
  }
  const items = (d.items || []).filter((it) => !/^AFSLUITING$/i.test(it.title?.trim() || ""));
  items.forEach((it, i) => {
    h.push(`<h2>${i + 1}. ${esc(it.title.toUpperCase())}</h2>`);
    if (it.actionBy) h.push(`<p><strong>AKSIE DEUR: ${esc(it.actionBy.toUpperCase())}</strong></p>`);
    for (const p of it.paragraphs || []) h.push(`<p>${esc(p)}</p>`);
    for (const pt of it.points || []) h.push(`<p><strong>${esc(pt.label)}:</strong> ${esc(pt.text)}</p>`);
  });
  h.push(`<h2>${items.length + 1}. AFSLUITING</h2>`);
  for (const p of d.closing || ["Die vergadering is met gebed afgesluit."]) h.push(`<p>${esc(p)}</p>`);

  const actions: ActionItem[] = [];
  const groups = (d.actions || []).filter((g) => g.rows?.length);
  if (groups.length) {
    h.push(`<h2>AKSIELYS</h2>`);
    for (const g of groups) {
      h.push(`<h3>${esc(g.topic.toUpperCase())}</h3>`);
      h.push(
        `<table><tbody><tr><th><p>OPVOLGAKSIE</p></th><th><p>VERANTWOORDELIKE</p></th><th><p>SPERDATUM</p></th></tr>${g.rows
          .map((r) => `<tr><td><p>${esc(r.action)}</p></td><td><p>${esc(r.who)}</p></td><td><p>${esc(r.when)}</p></td></tr>`)
          .join("")}</tbody></table>`,
      );
      for (const r of g.rows) actions.push({ id: newId(), topic: g.topic, action: r.action, who: r.who, when: r.when, done: false });
    }
  }
  return { html: h.join(""), actions };
}
