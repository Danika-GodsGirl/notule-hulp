import { isAuthed, unauthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 60;

// Makes a background picture (no text) for a WhatsApp post.
// Uses Cloudflare Workers AI (free daily allowance) when it is set up, otherwise Pollinations (free, no account).
export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt || prompt.length > 1000) return Response.json({ error: "Ongeldige versoek." }, { status: 400 });
  const full = `${prompt}. Beautiful, warm, high quality photograph or painting, soft light, plenty of calm empty space for text. No text, no letters, no words, no watermark.`;

  const acc = process.env.CLOUDFLARE_ACCOUNT_ID, tok = process.env.CLOUDFLARE_API_TOKEN;
  if (acc && tok) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: full, steps: 6 }),
    });
    if (r.ok) {
      const d = (await r.json()) as { result?: { image?: string } };
      if (d.result?.image) return Response.json({ image: `data:image/jpeg;base64,${d.result.image}` });
    }
  }
  try {
    const seed = Math.floor(Math.random() * 1e6);
    const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=1080&height=1080&nologo=true&seed=${seed}`, {
      signal: AbortSignal.timeout(50_000),
    });
    if (r.ok && (r.headers.get("content-type") || "").startsWith("image/")) {
      const buf = Buffer.from(await r.arrayBuffer());
      return Response.json({ image: `data:${r.headers.get("content-type")};base64,${buf.toString("base64")}` });
    }
  } catch {}
  return Response.json({ error: "Kon nie nou 'n prent maak nie. Kies een van die ingeboude agtergronde." }, { status: 502 });
}
