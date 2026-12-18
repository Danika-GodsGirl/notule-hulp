import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "nh_session";

// No APP_PASSWORD set = the app is open (no login). Set APP_PASSWORD on Vercel to turn a login on.
const open = () => !process.env.APP_PASSWORD;

function secret() {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}

export function makeToken() {
  const issued = Date.now().toString();
  const sig = createHmac("sha256", secret()).update(issued).digest("hex");
  return `${issued}.${sig}`;
}

export function checkToken(token: string | undefined | null) {
  if (!token || !secret()) return false;
  const [issued, sig] = token.split(".");
  if (!issued || !sig) return false;
  const expected = createHmac("sha256", secret()).update(issued).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  // Sessions last 90 days
  return Date.now() - Number(issued) < 90 * 24 * 3600 * 1000;
}

export function passwordMatches(input: string) {
  const pw = process.env.APP_PASSWORD || "";
  if (!pw) return false;
  const a = createHmac("sha256", "pw").update(input).digest();
  const b = createHmac("sha256", "pw").update(pw).digest();
  return timingSafeEqual(a, b);
}

export function isAuthed(req: Request) {
  if (open()) return true;
  const cookie = req.headers.get("cookie") || "";
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  return checkToken(match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : null);
}

export function unauthorized() {
  return Response.json({ error: "Meld asseblief weer aan." }, { status: 401 });
}
