export const MONTHS = ["Januarie", "Februarie", "Maart", "April", "Mei", "Junie", "Julie", "Augustus", "September", "Oktober", "November", "Desember"];
export const MONTHS_SHORT = ["Jan", "Feb", "Mrt", "Apr", "Mei", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Des"];
export const DAYS = ["Sondag", "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrydag", "Saterdag"];

export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y || 2000, (m || 1) - 1, d || 1, 12);
};

// The coming Sunday (or today if it is Sunday)
export function nextSunday(from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return iso(d);
}

export function longDate(s: string) {
  if (!s) return "";
  const d = parseIso(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export const coverDate = (s: string) => {
  const d = parseIso(s);
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`;
};
export const dayMonth = (s: string) => {
  const [, m, d] = s.split("-").map(Number);
  return `${pad(d)} ${MONTHS_SHORT[m - 1]}`;
};
export const slashDate = (s: string) => {
  const d = parseIso(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// Is the month/day of `s` within the 7 days starting on `sunday`?
export function inWeek(s: string, sunday: string) {
  if (!s) return false;
  const [, m, d] = s.split("-").map(Number);
  const start = parseIso(sunday);
  for (let i = 0; i < 7; i++) {
    const x = new Date(start);
    x.setDate(start.getDate() + i);
    if (x.getMonth() + 1 === m && x.getDate() === d) return i + 1; // order within the week
  }
  return false;
}

export function localPhone(p: unknown) {
  let s = String(p ?? "").replace(/[^\d+]/g, "");
  if (!s) return "";
  if (s.startsWith("+27")) s = "0" + s.slice(3);
  else if (s.startsWith("27") && s.length === 11) s = "0" + s.slice(2);
  else if (s.length === 9) s = "0" + s;
  return s;
}

export function titleCase(s: string) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}
