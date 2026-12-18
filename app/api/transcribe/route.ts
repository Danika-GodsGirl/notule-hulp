import { isAuthed, unauthorized } from "@/lib/auth";
import { missingKey, relayGroqError } from "@/lib/groq-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const key = process.env.GROQ_API_KEY;
  if (!key) return missingKey();

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) return Response.json({ error: "Geen klanklêer ontvang nie." }, { status: 400 });

  const out = new FormData();
  out.append("file", file, "deel.mp3");
  out.append("model", process.env.GROQ_WHISPER_MODEL || "whisper-large-v3");
  out.append("language", "af");
  out.append("response_format", "verbose_json");
  out.append("temperature", "0");
  const prompt = String(form.get("prompt") || "").slice(0, 700);
  if (prompt) out.append("prompt", prompt);

  const res = await fetch(`${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: out,
  });
  if (!res.ok) return relayGroqError(res);

  const data = (await res.json()) as {
    text?: string;
    duration?: number;
    segments?: { start: number; end: number; text: string; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number }[];
  };
  return Response.json({
    text: data.text || "",
    duration: data.duration ?? null,
    segments: (data.segments || []).map((s) => ({
      start: s.start,
      end: s.end,
      text: s.text,
      noSpeech: s.no_speech_prob ?? 0,
      logprob: s.avg_logprob ?? 0,
      compression: s.compression_ratio ?? 1,
    })),
  });
}
