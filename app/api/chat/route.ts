import { isAuthed, unauthorized } from "@/lib/auth";
import { missingKey, relayGroqError } from "@/lib/groq-server";

export const runtime = "nodejs";
export const maxDuration = 60;

type Msg = { role: "system" | "user" | "assistant"; content: string };

export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  const key = process.env.GROQ_API_KEY;
  if (!key) return missingKey();

  const body = (await req.json().catch(() => null)) as { messages?: Msg[]; maxTokens?: number; json?: boolean } | null;
  const messages = (body?.messages || []).filter((m) => m && typeof m.content === "string");
  const size = messages.reduce((n, m) => n + m.content.length, 0);
  if (!messages.length || size > 80_000) {
    return Response.json({ error: "Ongeldige versoek." }, { status: 400 });
  }
  const maxTokens = Math.min(Math.max(Number(body?.maxTokens) || 1500, 100), 4000);
  const model = process.env.GROQ_CHAT_MODEL || "openai/gpt-oss-120b";

  const base = { model, messages, temperature: 0.3, max_tokens: maxTokens, ...(body?.json ? { response_format: { type: "json_object" } } : {}) };
  const isReasoner = /gpt-oss/i.test(model);
  const call = (extra: object) =>
    fetch(`${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...base, ...extra }),
    });

  let res = await call(isReasoner ? { reasoning_effort: "low", include_reasoning: false } : {});
  if (res.status === 400 && isReasoner) res = await call({}); // in case these options are ever dropped
  if (res.status === 400 && body?.json) res = await fetch(`${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: maxTokens }) });
  if (!res.ok) return relayGroqError(res);

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return Response.json({ content: data.choices?.[0]?.message?.content || "" });
}
