"use client";

export class ApiError extends Error {
  constructor(message: string, public status: number, public detail?: string) {
    super(message);
  }
}

export type WaitInfo = { seconds: number; daily: boolean };

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Gekanselleer", "AbortError"));
    });
  });

// Calls our own API and quietly waits out Groq's free-tier limits instead of failing.
export async function callApi<T>(
  url: string,
  init: () => RequestInit,
  opts: { onWait?: (w: WaitInfo) => void; signal?: AbortSignal; maxWaits?: number } = {},
): Promise<T> {
  let waits = 0;
  let serverErrors = 0;
  for (;;) {
    let res: Response;
    try {
      res = await fetch(url, { ...init(), signal: opts.signal });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      if (++serverErrors > 4) throw new ApiError("Geen internetverbinding nie. Probeer weer.", 0);
      opts.onWait?.({ seconds: 10, daily: false });
      await sleep(10_000, opts.signal);
      continue;
    }
    if (res.ok) return (await res.json()) as T;

    const body = (await res.json().catch(() => ({}))) as { error?: string; retryAfter?: number; daily?: boolean; detail?: string };
    if (res.status === 429) {
      if (++waits > (opts.maxWaits ?? 40)) throw new ApiError("Die gratis limiet is vir nou bereik. Probeer later weer.", 429);
      const seconds = Math.min(Math.max(body.retryAfter || 20, 3), 3600);
      if (body.daily && seconds > 900) {
        throw new ApiError(
          "Die gratis daaglikse limiet is bereik. Kom môre terug en druk 'Gaan voort' – niks gaan verlore nie.",
          429,
        );
      }
      opts.onWait?.({ seconds, daily: Boolean(body.daily) });
      await sleep(seconds * 1000 + 500, opts.signal);
      continue;
    }
    if (res.status >= 500 && ++serverErrors <= 3) {
      opts.onWait?.({ seconds: 8, daily: false });
      await sleep(8000, opts.signal);
      continue;
    }
    throw new ApiError(body.error || `Fout ${res.status}`, res.status, body.detail);
  }
}

export async function chat(
  messages: { role: "system" | "user"; content: string }[],
  maxTokens: number,
  opts: { onWait?: (w: WaitInfo) => void; signal?: AbortSignal; json?: boolean } = {},
) {
  const r = await callApi<{ content: string }>(
    "/api/chat",
    () => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages, maxTokens, json: opts.json }) }),
    opts,
  );
  return r.content.trim();
}
