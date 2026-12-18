"use client";

// Shrinks a recording of any size (even several GB, audio or video) on this computer into
// small speech-quality MP3 pieces. The original file is read from disk bit by bit (WORKERFS),
// so it never has to fit in memory and is never uploaded anywhere.

export const CHUNK_SECONDS = 600; // 10 minutes per piece ≈ 2.4 MB, well within Vercel's and Groq's limits

export type CompressProgress = { phase: "loading" | "working"; fraction: number; detail?: string };

type FFmpegLike = {
  load: (cfg: { coreURL: string; wasmURL: string }) => Promise<boolean>;
  on: (ev: "log", cb: (e: { message: string }) => void) => void;
  exec: (args: string[]) => Promise<number>;
  createDir: (p: string) => Promise<boolean>;
  mount: (type: string, opts: { files: File[] }, point: string) => Promise<boolean>;
  unmount: (point: string) => Promise<boolean>;
  listDir: (p: string) => Promise<{ name: string; isDir: boolean }[]>;
  readFile: (p: string) => Promise<Uint8Array | string>;
  deleteFile: (p: string) => Promise<boolean>;
  terminate: () => void;
};

// Load ffmpeg from our own /public folder without letting the bundler touch it.
const dynamicImport = new Function("u", "return import(u)") as (u: string) => Promise<{ FFmpeg: new () => FFmpegLike }>;

function parseTime(s: string) {
  const m = s.match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

export async function compressRecording(
  file: File,
  onProgress: (p: CompressProgress) => void,
  signal?: AbortSignal,
): Promise<{ blobs: Blob[]; duration: number }> {
  onProgress({ phase: "loading", fraction: 0, detail: "Laai die klankverwerker (net die eerste keer stadig)…" });
  const origin = window.location.origin;
  const { FFmpeg } = await dynamicImport(`${origin}/ffmpeg/esm/index.js`);
  const ff = new FFmpeg();
  const abort = () => ff.terminate();
  signal?.addEventListener("abort", abort);

  let duration = 0;
  let lastLog = "";
  ff.on("log", ({ message }) => {
    lastLog = message;
    const d = message.match(/Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/);
    if (d && !duration) duration = parseTime(d[1]);
    const t = message.match(/time=\s*(\d+:\d+:\d+(?:\.\d+)?)/);
    if (t && duration) {
      const done = parseTime(t[1]);
      onProgress({ phase: "working", fraction: Math.min(done / duration, 0.999), detail: `${fmt(done)} van ${fmt(duration)}` });
    }
  });

  try {
    await ff.load({ coreURL: `${origin}/ffmpeg/core/ffmpeg-core.js`, wasmURL: `${origin}/ffmpeg/core/ffmpeg-core.wasm` });
    onProgress({ phase: "working", fraction: 0, detail: "Begin…" });
    await ff.createDir("/in");
    await ff.mount("WORKERFS", { files: [file] }, "/in");
    await ff.createDir("/out");

    const code = await ff.exec([
      "-i", `/in/${file.name}`,
      "-vn", "-map", "0:a:0",
      "-ac", "1", "-ar", "16000",
      "-c:a", "libmp3lame", "-b:a", "32k",
      "-f", "segment", "-segment_time", String(CHUNK_SECONDS), "-reset_timestamps", "1",
      "/out/deel%03d.mp3",
    ]);
    if (code !== 0) throw new Error(`Kon nie die opname lees nie. (${lastLog.slice(0, 160)})`);

    const names = (await ff.listDir("/out")).filter((e) => !e.isDir && e.name.endsWith(".mp3")).map((e) => e.name).sort();
    if (!names.length) throw new Error("Die opname het geen klank nie.");
    const blobs: Blob[] = [];
    for (const n of names) {
      const data = (await ff.readFile(`/out/${n}`)) as Uint8Array;
      blobs.push(new Blob([new Uint8Array(data)], { type: "audio/mpeg" }));
      await ff.deleteFile(`/out/${n}`);
    }
    await ff.unmount("/in").catch(() => {});
    onProgress({ phase: "working", fraction: 1, detail: "Klaar" });
    return { blobs, duration: duration || blobs.length * CHUNK_SECONDS };
  } finally {
    signal?.removeEventListener("abort", abort);
    try { ff.terminate(); } catch {}
  }
}

export function fmt(sec: number) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
