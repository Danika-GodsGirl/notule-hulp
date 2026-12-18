"use client";
import { slashDate } from "./dates";
import type { Meeting, Template } from "./types";

// Builds the Word file on top of the church's own minutes document (public/sjablone/notule-sjabloon.docx),
// so the emblem header, footer, margins and fonts stay exactly as in the original.

const x = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type RunStyle = { font?: "Arial" | "TNR"; b?: boolean; i?: boolean; u?: boolean; sz?: number; color?: string };

function rPr(s: RunStyle) {
  const f = s.font === "TNR" ? "Times New Roman" : "Arial";
  return `<w:rPr><w:rFonts w:ascii="${f}" w:eastAsia="Times New Roman" w:hAnsi="${f}" w:cs="${f}"/>${s.b ? "<w:b/><w:bCs/>" : ""}${s.i ? "<w:i/><w:iCs/>" : ""}${s.u ? '<w:u w:val="single"/>' : ""}${s.color ? `<w:color w:val="${s.color}"/>` : ""}${s.sz ? `<w:sz w:val="${s.sz}"/><w:szCs w:val="${s.sz}"/>` : ""}<w:lang w:val="af-ZA" w:eastAsia="en-ZA"/></w:rPr>`;
}
const run = (text: string, s: RunStyle) => `<w:r>${rPr(s)}<w:t xml:space="preserve">${x(text)}</w:t></w:r>`;

function runsOf(node: Node, s: RunStyle): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = (node.textContent || "").replace(/\s+/g, " ");
    return t ? run(t, s) : "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as Element;
  if (el.tagName === "BR") return `<w:r><w:br/></w:r>`;
  const n = { ...s };
  if (el.tagName === "STRONG" || el.tagName === "B") n.b = true;
  if (el.tagName === "EM" || el.tagName === "I") n.i = true;
  if (el.tagName === "U") n.u = true;
  return Array.from(el.childNodes).map((c) => runsOf(c, n)).join("");
}

const SPACED = `<w:spacing w:before="100" w:beforeAutospacing="1" w:after="100" w:afterAutospacing="1" w:line="240" w:lineRule="auto"/>`;
const RULE = `<w:pBdr><w:top w:val="single" w:sz="6" w:space="6" w:color="A0A0A0"/></w:pBdr>`;

function para(inner: string, opts: { noSpacing?: boolean; extra?: string; align?: string } = {}) {
  const ppr = `${opts.noSpacing ? '<w:pStyle w:val="NoSpacing"/>' : ""}${opts.extra || ""}${opts.noSpacing ? "" : SPACED}${opts.align ? `<w:jc w:val="${opts.align}"/>` : ""}`;
  return `<w:p><w:pPr>${ppr}</w:pPr>${inner}</w:p>`;
}

function table(el: Element) {
  const widths = [4800, 2900, 1929];
  const border = `<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>`;
  const rows = Array.from(el.querySelectorAll("tr"));
  const body = rows
    .map((tr, ri) => {
      const cells = Array.from(tr.children);
      const head = ri === 0 && (tr.querySelector("th") || /OPVOLGAKSIE/i.test(tr.textContent || ""));
      return `<w:tr>${cells
        .map((c, ci) => {
          const w = widths[ci] || 2000;
          const shd = head ? `<w:shd w:val="clear" w:color="auto" w:fill="1F4E79"/>` : "";
          const style: RunStyle = head ? { b: true, color: "FFFFFF" } : {};
          return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${border}${shd}<w:vAlign w:val="center"/></w:tcPr>${para(runsOf(c, style), { noSpacing: true, extra: '<w:spacing w:before="40" w:after="40"/>' })}</w:tc>`;
        })
        .join("")}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="9629" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${body}</w:tbl>${para("", { noSpacing: true })}`;
}

export function htmlToWordBody(html: string) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const out: string[] = [];
  let first = true;
  for (const el of Array.from(doc.body.firstElementChild!.children)) {
    const tag = el.tagName;
    const text = (el.textContent || "").trim();
    if (tag === "H1") {
      out.push(para(runsOf(el, { font: "TNR", b: true, sz: 40 })));
    } else if (tag === "H2") {
      const aksielys = /^AKSIELYS/i.test(text);
      if (aksielys) out.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
      out.push(
        para(runsOf(el, { b: true, sz: aksielys ? 28 : 24 }), {
          noSpacing: !aksielys,
          extra: aksielys ? "" : `${first ? "" : RULE}<w:spacing w:before="240" w:after="0"/><w:keepNext/>`,
        }),
      );
      first = false;
    } else if (tag === "H3") {
      out.push(para(runsOf(el, { b: true }), { extra: "<w:keepNext/>" }));
    } else if (tag === "UL" || tag === "OL") {
      for (const li of Array.from(el.querySelectorAll(":scope > li")))
        out.push(para(runsOf(li, {}), { extra: '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="7"/></w:numPr>' }));
    } else if (tag === "TABLE") {
      out.push(table(el));
    } else if (tag === "P") {
      if (/^(Datum|Tyd|Plek):/i.test(text)) out.push(para(runsOf(el, { font: "TNR", b: true, sz: 24 })));
      else if (/^(TEENWOORDIG|VERSKONINGS):/.test(text)) out.push(para(runsOf(el, { font: "TNR", sz: 24 }), { noSpacing: /^VERSKONINGS/.test(text) }));
      else if (/^AKSIE DEUR/i.test(text)) out.push(para(runsOf(el, { b: true, sz: 24 }), { noSpacing: true, extra: '<w:spacing w:after="120"/><w:keepNext/>' }));
      else if (!text) out.push(para("", { noSpacing: true }));
      else out.push(para(runsOf(el, {})));
    } else if (text) out.push(para(runsOf(el, {})));
  }
  // Signature block, as in the original
  const tnr: RunStyle = { font: "TNR", b: true };
  out.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
  out.push(para(run("GETEKEN:", { ...tnr, sz: 24 }), { noSpacing: true }));
  for (const who of ["VOORSITTER", "SKRIBA"]) {
    out.push(para("", { noSpacing: true }), para("", { noSpacing: true }), para("", { noSpacing: true }));
    out.push(para(run("____________________________", tnr) + `<w:r><w:tab/></w:r>` + run("DATUM", tnr), { noSpacing: true, extra: '<w:tabs><w:tab w:val="left" w:pos="6400"/></w:tabs>' }));
    out.push(para(run(who, tnr), { noSpacing: true }));
  }
  return out.join("");
}

export async function notuleWordBlob(m: Meeting, t: Template) {
  const JSZip = (await import("jszip")).default;
  const res = await fetch("/sjablone/notule-sjabloon.docx");
  if (!res.ok) throw new Error("Kon nie die notule-sjabloon laai nie.");
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const docXml = await zip.file("word/document.xml")!.async("string");
  zip.file("word/document.xml", docXml.replace("{{BODY}}", htmlToWordBody(m.notuleHtml)));
  const foot = await zip.file("word/footer1.xml")!.async("string");
  // Footer: add page numbers and fill in the meeting type and date
  const pageNo = `<w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
  let f = foot.replace("{{VERGADERING}}", x(t.footerTitle)).replace("{{DATUM}}", x(m.date ? slashDate(m.date) : ""));
  f = f.replace(/(<w:ftr[^>]*>)/, `$1${pageNo}`);
  zip.file("word/footer1.xml", f);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
