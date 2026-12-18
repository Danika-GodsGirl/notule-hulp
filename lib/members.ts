"use client";
import { dayMonth, inWeek, localPhone, pad, titleCase } from "./dates";
import { newId } from "./db";
import type { Couple, Member, PersonLine } from "./types";

// Common Afrikaans women's names, so a couple reads "Danie en Ann" (husband first) as on the kerkblad.
const FEMALE = new Set(
  "toekie danita rika carika marietjie denise mariette mariska moira bets zhani amelia rita heloise eurika magda cornelia rialda melody rina anthea hettie ann anna bernice danika doreth leentje helen marna esther elize martie suzette petro karina christelle annerie elsa elmarie marie maria susan sonja karen leonie lizette annette anneline charlene chantal liezl mariaan marlene hester johanna sanet ronel yolande annelie madelein madeleine erika tanya tania jeanette nicolene ilze ilse riana rentia wilma alet aletta lettie sarie sannie bettie miemie hannie lena loraine lorraine adri adrie juanita sunette carina corlia elna ina mona nita rene renate reinette rochelle sharon wilna zelda zanele estelle".split(" "),
);

type Row = Record<string, unknown>;

function parseDate(v: unknown): { y: number; m: number; d: number } | null {
  if (v instanceof Date && !isNaN(v.getTime())) return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return { y: +m[3], m: +m[2], d: +m[1] };
  return null;
}
const isoOf = (p: { y: number; m: number; d: number }) => `${String(p.y).padStart(4, "0")}-${pad(p.m)}-${pad(p.d)}`;

async function readSheets(file: File) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  return wb.SheetNames.map((n) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, raw: true, defval: "" }));
}

export type ImportResult = { members: Member[]; couples: Couple[]; warnings: string[] };

// Reads the church's Excel lists (birthdays: Van | Noemnaam | Geb Dat | … | Selfoon;
// anniversaries: Van | Noemnaam | Selfoon | Datum | Datum). Works with several files and sheets.
export async function importExcel(files: File[]): Promise<ImportResult> {
  const members: Member[] = [];
  const weddingRows: { last: string; first: string; phone: string; date: ReturnType<typeof parseDate>; alt: ReturnType<typeof parseDate> }[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    for (const rows of await readSheets(file)) {
      const hi = rows.findIndex((r) => r.some((c) => String(c).trim() === "Van") && r.some((c) => /noemnaam/i.test(String(c))));
      if (hi < 0) continue;
      const head = rows[hi].map((c) => String(c).trim().toLowerCase());
      const col = (re: RegExp) => head.findIndex((h) => re.test(h));
      const iVan = col(/^van$/), iNaam = col(/noemnaam/), iFoon = col(/selfoon|sel|foon/);
      const isBirthday = head.some((h) => /geb/.test(h));
      const iDate = isBirthday ? col(/geb/) : col(/datum/);
      const iAlt = head.findIndex((h, i) => i > iDate && /geb|datum/.test(h));
      for (const r of rows.slice(hi + 1)) {
        const last = titleCase(String(r[iVan] ?? ""));
        const first = titleCase(String(r[iNaam] ?? ""));
        if (!last || !first || /^\d+$/.test(last)) continue;
        const date = parseDate(r[iDate]);
        const alt = iAlt >= 0 ? parseDate(r[iAlt]) : null;
        const phone = localPhone(r[iFoon]);
        if (isBirthday) {
          const p = date || alt;
          let note: string | undefined;
          if (!p) note = "Die geboortedatum ontbreek in die lys.";
          else if (date && alt && (date.m !== alt.m || date.d !== alt.d))
            note = `Kontroleer die datum: die lys gee ${pad(date.d)}/${pad(date.m)}/${date.y} maar sorteer dit op ${pad(alt.d)}/${pad(alt.m)}.`;
          if (note) warnings.push(`${first} ${last}: ${note}`);
          members.push({ id: newId(), firstName: first, lastName: last, birthday: p ? isoOf(p) : "", phone, active: true, note });
        } else weddingRows.push({ last, first, phone, date, alt });
      }
    }
  }

  // Remove duplicate birthdays (same person on two sheets)
  const seen = new Set<string>();
  const uniq = members.filter((m) => {
    const k = `${m.firstName}|${m.lastName}|${m.birthday.slice(5)}`.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // Pair the two spouses of each anniversary
  const couples: Couple[] = [];
  const used = new Set<number>();
  const md = (r: (typeof weddingRows)[number]) => {
    const p = r.alt || r.date;
    return p ? `${pad(p.m)}-${pad(p.d)}` : "";
  };
  const words = (s: string) => s.toLowerCase().split(/\s+/);
  weddingRows.forEach((a, i) => {
    if (used.has(i)) return;
    const j = weddingRows.findIndex(
      (b, k) => k > i && !used.has(k) && md(b) === md(a) && words(b.last).some((w) => words(a.last).includes(w)),
    );
    used.add(i);
    const b = j >= 0 ? weddingRows[j] : null;
    if (j >= 0) used.add(j);
    const pair = b ? [a, b] : [a];
    // husband first
    const sorted = [...pair].sort((x, y) => Number(FEMALE.has(x.first.toLowerCase())) - Number(FEMALE.has(y.first.toLowerCase())));
    const lastName = pair.map((p) => p.last).sort((x, y) => x.length - y.length)[0];
    // The kerkblad uses the number of the second person in the list
    const phone = (b?.phone || a.phone || "").trim() || a.phone;
    const real = pair.map((p) => p.date).find(Boolean);
    const alt = pair.map((p) => p.alt).find(Boolean);
    let note: string | undefined;
    if (real && alt && (real.m !== alt.m || real.d !== alt.d)) {
      note = `Kontroleer die datum: die lys gee ${pad(real.d)}/${pad(real.m)}/${real.y} maar sorteer dit op ${pad(alt.d)}/${pad(alt.m)}.`;
      warnings.push(`${sorted.map((p) => p.first).join(" en ")} ${lastName}: ${note}`);
    }
    const p = real || alt;
    if (!p) note = "Die troudatum ontbreek in die lys.";
    else if (!real) note = note || "Die troujaar ontbreek in die lys.";
    if (!p || !real) warnings.push(`${sorted.map((x) => x.first).join(" en ")} ${lastName}: ${note}`);
    couples.push({
      id: newId(),
      names: sorted.map((x) => x.first).join(" en "),
      lastName,
      weddingDate: p ? isoOf(real ? real : { y: 0, m: p.m, d: p.d }) : "",
      phone,
      active: true,
      note,
    });
  });

  return { members: uniq, couples, warnings };
}

// Lines for the kerkblad: everyone whose day falls in the week starting on this Sunday.
export function birthdaysForWeek(members: Member[], sunday: string): PersonLine[] {
  return members
    .filter((m) => m.active)
    .map((m) => ({ m, o: inWeek(m.birthday, sunday) }))
    .filter((x) => x.o)
    .sort((a, b) => Number(a.o) - Number(b.o))
    .map(({ m }) => ({ id: newId(), name: `${m.firstName} ${m.lastName}`, date: dayMonth(m.birthday), phone: m.phone }));
}

export function anniversariesForWeek(couples: Couple[], sunday: string): PersonLine[] {
  return couples
    .filter((c) => c.active)
    .map((c) => ({ c, o: inWeek(c.weddingDate, sunday) }))
    .filter((x) => x.o)
    .sort((a, b) => Number(a.o) - Number(b.o))
    .map(({ c }) => {
      const y = c.weddingDate.slice(0, 4);
      return { id: newId(), name: `${c.names} ${c.lastName}`, date: `${dayMonth(c.weddingDate)}${y !== "0000" ? " " + y : ""}`, phone: c.phone };
    });
}

export type Issue = { id: string; kind: "member" | "couple"; name: string; text: string };

// Everything in the member list that the church office should check.
export function findIssues(members: Member[], couples: Couple[]): Issue[] {
  const out: Issue[] = [];
  for (const m of members) {
    if (!m.active) continue;
    const name = `${m.firstName} ${m.lastName}`.trim() || "(sonder naam)";
    if (m.note) out.push({ id: m.id, kind: "member", name, text: m.note });
    else if (!m.birthday) out.push({ id: m.id, kind: "member", name, text: "Die geboortedatum ontbreek." });
  }
  for (const c of couples) {
    if (!c.active) continue;
    const name = `${c.names} ${c.lastName}`.trim() || "(sonder naam)";
    if (c.note) out.push({ id: c.id, kind: "couple", name, text: c.note });
    else if (!c.weddingDate) out.push({ id: c.id, kind: "couple", name, text: "Die troudatum ontbreek." });
  }
  return out;
}
