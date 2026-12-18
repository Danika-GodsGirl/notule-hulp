// Turns a Groq error response into something the browser can act on (wait and retry, or show a message).
export async function relayGroqError(res: Response) {
  const text = await res.text().catch(() => "");
  if (res.status === 429) {
    const header = Number(res.headers.get("retry-after"));
    let retryAfter = Number.isFinite(header) && header > 0 ? header : 20;
    const m = text.match(/try again in\s+(?:(\d+)m)?([\d.]+)s/i);
    if (m) retryAfter = Math.max(retryAfter, Number(m[1] || 0) * 60 + Number(m[2]));
    const daily = /per day|\bRPD\b|\bTPD\b|\bASD\b/i.test(text);
    return Response.json(
      { error: "rate_limit", daily, retryAfter: Math.ceil(retryAfter), detail: text.slice(0, 400) },
      { status: 429 },
    );
  }
  return Response.json(
    { error: `Groq het 'n fout gegee (${res.status}).`, detail: text.slice(0, 600) },
    { status: res.status >= 500 ? 502 : res.status },
  );
}

export function missingKey() {
  return Response.json({ error: "Die GROQ_API_KEY is nie op Vercel ingestel nie." }, { status: 500 });
}
