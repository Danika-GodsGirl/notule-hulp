"use client";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  TextRun,
  type IRunOptions,
} from "docx";
import { fmt } from "./audio";
import type { Meeting } from "./types";

const FONT = "Arial";

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function safeName(s: string) {
  return (s || "Notule").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 _.-]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "Notule";
}

function runs(node: Node, style: Partial<IRunOptions> = {}): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent || "").replace(/\s+/g, " ");
    return text ? [new TextRun({ text, font: FONT, size: 22, ...style })] : [];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName;
  if (tag === "BR") return [new TextRun({ text: "", break: 1, font: FONT })];
  const next = { ...style };
  if (tag === "STRONG" || tag === "B") next.bold = true;
  if (tag === "EM" || tag === "I") next.italics = true;
  if (tag === "U") next.underline = {};
  return Array.from(el.childNodes).flatMap((c) => runs(c, next));
}

function blocks(html: string): Paragraph[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const out: Paragraph[] = [];
  const visit = (el: Element, listType?: "bullet" | "number", level = 0) => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName;
      if (tag === "UL" || tag === "OL") {
        visit(child, tag === "UL" ? "bullet" : "number", listType ? level + 1 : 0);
      } else if (tag === "LI") {
        const nested = Array.from(child.children).filter((c) => c.tagName === "UL" || c.tagName === "OL");
        const textNodes = Array.from(child.childNodes).filter((c) => !(c instanceof Element && (c.tagName === "UL" || c.tagName === "OL")));
        out.push(
          new Paragraph({
            children: textNodes.flatMap((n) => (n instanceof Element && n.tagName === "P" ? Array.from(n.childNodes).flatMap((x) => runs(x)) : runs(n))),
            numbering: { reference: listType === "number" ? "nommers" : "kolle", level: Math.min(level, 2) },
            spacing: { after: 60 },
          }),
        );
        nested.forEach((n) => visit(n, n.tagName === "UL" ? "bullet" : "number", level + 1));
      } else if (tag === "H1") {
        const lastTitle = child.nextElementSibling?.tagName !== "H1";
        out.push(new Paragraph({ children: runs(child, { bold: true, size: 24 }), alignment: AlignmentType.CENTER, spacing: { after: lastTitle ? 280 : 40 }, heading: HeadingLevel.TITLE }));
      } else if (tag === "H2") {
        out.push(new Paragraph({ children: runs(child, { bold: true, size: 22 }), heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 80 } }));
      } else if (tag === "H3") {
        out.push(new Paragraph({ children: runs(child, { bold: true, italics: false, size: 22 }), heading: HeadingLevel.HEADING_2, spacing: { before: 160, after: 60 } }));
      } else if (tag === "HR") {
        out.push(new Paragraph({ text: "" }));
      } else {
        out.push(new Paragraph({ children: runs(child), spacing: { after: 100 }, alignment: AlignmentType.LEFT }));
      }
    }
  };
  visit(doc.body.firstElementChild!);
  return out;
}

function makeDoc(children: Paragraph[]) {
  const levels = (format: (typeof LevelFormat)[keyof typeof LevelFormat], texts: string[]) =>
    texts.map((text, level) => ({
      level,
      format,
      text,
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
    }));
  return new Document({
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        { id: "Title", name: "Title", basedOn: "Normal", run: { font: FONT, size: 24, bold: true, color: "000000" } },
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", run: { font: FONT, size: 22, bold: true, color: "000000" } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", run: { font: FONT, size: 22, bold: true, color: "000000" } },
      ],
    },
    numbering: {
      config: [
        { reference: "kolle", levels: levels(LevelFormat.BULLET, ["•", "–", "•"]) },
        { reference: "nommers", levels: levels(LevelFormat.DECIMAL, ["%1.", "%2.", "%3."]) },
      ],
    },
    sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }],
  });
}

export async function notuleDocx(m: Meeting) {
  const paras = blocks(m.notuleHtml);
  const blob = await Packer.toBlob(makeDoc(paras));
  download(blob, `Notule - ${safeName(m.title)} ${m.date}.docx`);
}


export async function transcriptDocx(m: Meeting) {
  const children = [
    new Paragraph({ children: [new TextRun({ text: `Transkripsie: ${m.title}`, bold: true, size: 28, font: FONT })], spacing: { after: 80 } }),
    new Paragraph({ children: [new TextRun({ text: [m.date, m.time, m.place].filter(Boolean).join(" · "), font: FONT, size: 20, color: "555555" })], spacing: { after: 240 } }),
    ...m.segments.map(
      (s) =>
        new Paragraph({
          children: [
            new TextRun({ text: `[${fmt(s.start)}]  `, font: FONT, size: 18, color: "777777" }),
            new TextRun({ text: s.text, font: FONT, size: 22 }),
          ],
          spacing: { after: 80 },
        }),
    ),
  ];
  download(await Packer.toBlob(makeDoc(children)), `Transkripsie - ${safeName(m.title)} ${m.date}.docx`);
}

export function transcriptTxt(m: Meeting, withTimes: boolean) {
  const body = m.segments.map((s) => (withTimes ? `[${fmt(s.start)}] ${s.text}` : s.text)).join(withTimes ? "\n" : " ");
  const header = `Transkripsie: ${m.title}\n${[m.date, m.time, m.place].filter(Boolean).join(" · ")}\n\n`;
  download(new Blob([header + body], { type: "text/plain;charset=utf-8" }), `Transkripsie - ${safeName(m.title)} ${m.date}.txt`);
}

export function printHtml(title: string, html: string) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Laat asseblief opspringvensters (pop-ups) toe om te druk.");
    return;
  }
  w.document.write(`<!doctype html><html lang="af"><head><meta charset="utf-8"><title>${title}</title>
<style>
  @page { size: A4; margin: 2cm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.45; color: #000; }
  .kop { border: 1px solid #000; text-align: center; font-weight: bold; padding: 4pt; margin-bottom: 16pt; font-size: 10pt; }
  h1 { font-family: "Times New Roman", serif; font-size: 20pt; margin: 0 0 12pt; }
  h2 { font-size: 12pt; margin: 14pt 0 2pt; padding-top: 8pt; border-top: 1px solid #aaa; }
  h3 { font-size: 11pt; margin: 10pt 0 4pt; }
  p { margin: 0 0 6pt; }
  table { border-collapse: collapse; width: 100%; margin: 4pt 0 10pt; }
  th, td { border: 1px solid #000; padding: 3pt 5pt; vertical-align: top; font-size: 10pt; text-align: left; }
  th { background: #1f4e79; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  th p, td p { margin: 0; }
</style></head><body><div class="kop">NEDERDUITSCH HERVORMDE KERK VAN AFRIKA<br>GEMEENTE EL-FLORA</div>${html}<script>setTimeout(function(){window.print();},300);</script></body></html>`);
  w.document.close();
}
