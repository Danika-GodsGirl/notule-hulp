import { isAuthed, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Out = {
  title?: string;
  views?: number; // since the start date when linked, otherwise lifetime
  subscribers?: number;
  shares?: number;
  saViews?: number;
  saPct?: number;
  usaPct?: number;
  linked: boolean;
};

async function accessToken(refresh: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refresh,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      grant_type: "refresh_token",
    }),
  });
  const d = (await r.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!d.access_token) throw new Error(d.error === "invalid_grant" ? "relink" : "Google het die koppeling geweier.");
  return d.access_token;
}

// POST { refreshToken?, since?: yyyy-mm-dd, handle? }
export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const { refreshToken, handle } = (await req.json().catch(() => ({}))) as { refreshToken?: string; handle?: string };
  const today = new Date().toISOString().slice(0, 10);

  // Full figures: the channel owner has linked the channel (YouTube Analytics)
  if (refreshToken && process.env.GOOGLE_CLIENT_ID) {
    try {
      const tok = await accessToken(refreshToken);
      const H = { Authorization: `Bearer ${tok}` };
      const ch = await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&mine=true", { headers: H }).then((r) => r.json());
      const c = ch.items?.[0];
      // Count everything since the channel was created (first video until today)
      const start = String(c?.snippet?.publishedAt || "2015-01-01").slice(0, 10);
      const base = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel%3D%3DMINE&startDate=${start}&endDate=${today}`;
      const tot = await fetch(`${base}&metrics=shares`, { headers: H }).then((r) => r.json());
      if (tot.error) throw new Error(tot.error.message || "YouTube Analytics het ’n fout gegee.");
      const [shares = 0] = (tot.rows?.[0] as number[]) || [];
      const views = Number(c?.statistics?.viewCount || 0); // lifetime views of all videos
      const out: Out = {
        linked: true,
        title: c?.snippet?.title,
        views,
        shares,
        subscribers: Number(c?.statistics?.subscriberCount || 0),
      };
      return Response.json(out);
    } catch (e) {
      const m = (e as Error).message;
      return Response.json({ error: m === "relink" ? "relink" : m }, { status: 200 });
    }
  }

  // Basic figures with an API key (public numbers only)
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "notlinked" }, { status: 200 });
  const r = await fetch(
    `https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&forHandle=${encodeURIComponent(handle || "@NHKEl-FloraMedia")}&key=${key}`,
    { cache: "no-store" },
  );
  const d = await r.json().catch(() => ({}));
  const c = d.items?.[0];
  if (!c) return Response.json({ error: "Kanaal nie gevind nie." }, { status: 200 });
  const out: Out = { linked: false, title: c.snippet?.title, views: Number(c.statistics?.viewCount || 0), subscribers: Number(c.statistics?.subscriberCount || 0) };
  return Response.json(out);
}
