"use client";
import { chat, type WaitInfo } from "./api";
import { fmt } from "./audio";
import type { Meeting, Settings, Template } from "./types";

// Groq's free tier allows about 8 000 tokens a minute, so a long transcript is read in parts:
// first short notes per part, then one pass that writes the minutes from those notes.
const PART_CHARS = 11_000;

export function transcriptText(m: Meeting, withTimes = true) {
  return m.segments.map((s) => (withTimes ? `[${fmt(s.start)}] ${s.text}` : s.text)).join("\n");
}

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

export function fillHeading(t: Template, m: Meeting, s: Settings) {
  const datum = m.date
    ? new Date(m.date + "T12:00:00").toLocaleDateString("af-ZA", { day: "numeric", month: "long", year: "numeric" })
    : "[datum]";
  return t.heading
    .replaceAll("{gemeente}", s.congregation || "[gemeente]")
    .replaceAll("{vergadering}", (m.title || "vergadering").toUpperCase())
    .replaceAll("{datum}", datum.toUpperCase())
    .replaceAll("{tyd}", m.time || "[tyd]")
    .replaceAll("{plek}", (m.place || "[plek]").toUpperCase());
}

const NOTES_SYSTEM = `You help a church secretary of the Nederduitsch Hervormde Kerk van Afrika (NHKA) prepare meeting minutes (notules).
You receive one part of an automatic Afrikaans transcript of a meeting. The transcript contains speech-recognition errors; interpret sensibly.
Extract ONLY what matters for formal minutes, in Afrikaans, as compact lines using these labels:
SAAK: <topic>
BESPREKING: <1-3 sentence summary>
VOORSTEL: <proposal> (voorgestel deur X, gesekondeer deur Y – only if said)
BESLUIT: <decision>
AKSIE: <task> – <who> – <when>
Also note: opening/closing prayers and scripture readings, attendance and apologies, approval of previous minutes, correspondence, financial figures, dates of next meetings.
Never invent names, figures or decisions. Mark doubtful words with [?]. Ignore small talk. Maximum 350 words.`;

export async function generateNotule(
  m: Meeting,
  t: Template,
  s: Settings,
  onProgress: (message: string, fraction: number, wait?: WaitInfo) => void,
  signal?: AbortSignal,
) {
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
      900,
      { signal, onWait: (w) => onProgress(`${msg} Wag ${w.seconds}s vir die gratis limiet…`, i / steps, w) },
    );
    notes.push(`--- Deel ${i + 1} ---\n${n}`);
  }

  // Very long meetings: shorten the notes in groups so the final request fits the free limit.
  let round = 0;
  while (notes.join("\n\n").length > 12_000 && notes.length > 1 && round < 4) {
    round++;
    const merged: string[] = [];
    for (let i = 0; i < notes.length; i += 3) {
      const group = notes.slice(i, i + 3).join("\n\n");
      const msg = "Som lang vergadering verder op…";
      onProgress(msg, parts.length / steps);
      merged.push(
        await chat(
          [
            { role: "system", content: NOTES_SYSTEM.replace("Maximum 350 words.", "Maximum 450 words.") },
            { role: "user", content: `Combine and shorten these notes, keep every decision, proposal, action, name and figure:\n\n${group}` },
          ],
          1000,
          { signal, onWait: (w) => onProgress(`${msg} Wag ${w.seconds}s…`, parts.length / steps, w) },
        ),
      );
    }
    notes.splice(0, notes.length, ...merged);
  }

  const heading = fillHeading(t, m, s);
  const sections = t.sections.map((sec, i) => `${i + 1}. ${sec.title.toUpperCase()} – ${sec.guidance}`).join("\n");
  const details = [
    `Vergadering: ${m.title}`,
    `Datum: ${m.date || "onbekend"}, tyd: ${m.time || "onbekend"}, plek: ${m.place || "onbekend"}`,
    m.chair && `Voorsitter: ${m.chair}`,
    m.present && `Teenwoordig: ${m.present}`,
    m.apologies && `Verskonings: ${m.apologies}`,
    m.extraNotes && `Opmerkings van die skriba: ${m.extraNotes}`,
  ]
    .filter(Boolean)
    .join("\n");

  const system = `You write formal church meeting minutes (notules) in Afrikaans for the Nederduitsch Hervormde Kerk van Afrika.
Writing rules from the secretary:
${t.style}

Output format: clean HTML only (no markdown, no <html> or <body>, no code fences). Use only these tags: h2, h3, p, ul, ol, li, strong, em, br.
- One <h2> per numbered section, exactly following the template numbering, e.g. <h2>1. OPENING</h2>.
- Use <h3> for numbered sub-items such as <h3>10.1 Kerkbasaar</h3>.
- Put every decision in its own <p><strong>Besluit:</strong> …</p> and every task in <p><strong>Aksie:</strong> …</p>.
- If nothing was said about a section, write <p>Geen.</p> (or leave the section with a short placeholder like [Vul in] if it clearly must have content).
- Do not write the heading block or signature lines; those are added automatically.`;

  const user = `TEMPLATE SECTIONS (use in this order):
${sections}

MEETING DETAILS PROVIDED BY THE SECRETARY:
${details}

NOTES EXTRACTED FROM THE RECORDING (in order):
${notes.join("\n\n")}

Write the complete minutes now.`;

  const finalMsg = "Skryf die notule volgens die sjabloon…";
  onProgress(finalMsg, parts.length / steps);
  const raw = await chat(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    3000,
    { signal, onWait: (w) => onProgress(`${finalMsg} Wag ${w.seconds}s vir die gratis limiet…`, parts.length / steps, w) },
  );

  const headingHtml = heading
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => `<h1>${esc(l)}</h1>`)
    .join("");
  const sigHtml = t.signature
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => `<p>${esc(l)}</p>`)
    .join("");
  onProgress("Klaar", 1);
  return `${headingHtml}${sanitize(raw)}<p></p>${sigHtml}`;
}

export function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

const ALLOWED = new Set(["H1", "H2", "H3", "P", "UL", "OL", "LI", "STRONG", "B", "EM", "I", "U", "BR"]);

// Keep only simple formatting tags from the AI output.
export function sanitize(html: string) {
  const cleaned = html.replace(/^```(?:html)?/i, "").replace(/```\s*$/, "").trim();
  const doc = new DOMParser().parseFromString(`<div>${cleaned}</div>`, "text/html");
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent || "");
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as Element;
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "TEMPLATE"].includes(el.tagName)) return "";
    const inner = Array.from(el.childNodes).map(walk).join("");
    if (!ALLOWED.has(el.tagName)) return inner;
    const tag = el.tagName.toLowerCase();
    return tag === "br" ? "<br>" : `<${tag}>${inner}</${tag}>`;
  };
  const root = doc.body.firstElementChild!;
  const out = Array.from(root.childNodes).map(walk).join("");
  // Text not wrapped in a block becomes a paragraph
  return /^\s*</.test(out) ? out : `<p>${out}</p>`;
}
