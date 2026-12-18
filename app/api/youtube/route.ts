import { isAuthed, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Public channel figures (total views, subscribers, videos) with a free YouTube Data API key.
export async function GET(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "nokey" }, { status: 200 });
  const handle = new URL(req.url).searchParams.get("handle") || "@NHKEl-FloraMedia";
  const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&forHandle=${encodeURIComponent(handle)}&key=${key}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return Response.json({ error: `YouTube het 'n fout gegee (${res.status}).` }, { status: 502 });
  const data = (await res.json()) as { items?: { snippet?: { title?: string }; statistics?: { viewCount?: string; subscriberCount?: string; videoCount?: string } }[] };
  const ch = data.items?.[0];
  if (!ch) return Response.json({ error: "Kanaal nie gevind nie." }, { status: 404 });
  return Response.json({
    title: ch.snippet?.title || "",
    views: Number(ch.statistics?.viewCount || 0),
    subscribers: Number(ch.statistics?.subscriberCount || 0),
    videos: Number(ch.statistics?.videoCount || 0),
  });
}
