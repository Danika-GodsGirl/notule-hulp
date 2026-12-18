import { isAuthed, unauthorized } from "@/lib/auth";
import { missingKey } from "@/lib/groq-server";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reads YouTube figures from one or more screenshots with a free Groq vision model.
const MODELS = [process.env.GROQ_VISION_MODEL, "qwen/qwen3.6-27b", "meta-llama/llama-4-scout-17b-16e-instruct", "meta-models/muse-spark-open"].filter(
  Boolean,
) as string[];

const PROMPT = `These are screenshots from YouTube Studio / YouTube for a church channel.
Find these numbers:
- "views": the TOTAL number of views (prefer the lifetime / all-time total if shown; otherwise the largest views figure shown),
- "shares": the number of shares (if shown),
- "subscribers": the number of subscribers.
Return ONLY JSON like {"views": 932, "shares": 57, "subscribers": 22}. Use plain whole numbers without spaces or commas (1.2K -> 1200). Use null for anything not visible. Do not guess.
On the YouTube phone app "Analytics – All time" screen the figures are the big numbers above the labels "Subscribers", "Views" and "Shares". IGNORE "Likes", "Recent views", "Last 7 days" and the "Latest creation" video's own numbers.`;

export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const key = process.env.GROQ_API_KEY;
  if (!key) return missingKey();
  const { images } = (await req.json().catch(() => ({}))) as { images?: string[] };
  const imgs = (images || []).filter((x) => typeof x === "string" && x.startsWith("data:image/")).slice(0, 4);
  if (!imgs.length) return Response.json({ error: "Geen prent ontvang nie." }, { status: 400 });

  let lastError = "";
  for (const model of MODELS) {
    const r = await fetch(`${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 800,
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, ...imgs.map((url) => ({ type: "image_url", image_url: { url } }))] }],
      }),
    });
    if (r.status === 429) return Response.json({ error: "Die gratis limiet is bereik. Probeer oor ’n minuut weer." }, { status: 429 });
    if (!r.ok) {
      lastError = `${model}: ${r.status}`;
      continue; // model retired or not available: try the next one
    }
    const d = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const text = (d.choices?.[0]?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "");
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) {
      lastError = "geen syfers gevind";
      continue;
    }
    try {
      const j = JSON.parse(m[0]) as Record<string, unknown>;
      const num = (v: unknown) => {
        if (v === null || v === undefined || v === "") return null;
        const n = Number(String(v).replace(/[\s,]/g, ""));
        return Number.isFinite(n) ? Math.round(n) : null;
      };
      return Response.json({ views: num(j.views), shares: num(j.shares), subscribers: num(j.subscribers) });
    } catch {
      lastError = "kon nie lees nie";
    }
  }
  return Response.json({ error: `Kon nie die skermskoot lees nie (${lastError}). Tik die syfers solank self in.` }, { status: 502 });
}
