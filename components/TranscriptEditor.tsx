"use client";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/audio";
import { getAudioChunk } from "@/lib/db";
import type { Meeting, Segment } from "@/lib/types";

function AutoText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + 2 + "px";
    }
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} spellCheck lang="af" />;
}

const Row = memo(function Row({
  s,
  playing,
  readOnly,
  onPlay,
  onEdit,
}: {
  s: Segment;
  playing: boolean;
  readOnly?: boolean;
  onPlay: (s: Segment) => void;
  onEdit: (id: string, text: string) => void;
}) {
  return (
    <div className="seg">
      <button className={`time ${playing ? "playing" : ""}`} onClick={() => onPlay(s)} title="Speel">
        {playing ? "❚❚ " : "▶ "}
        {fmt(s.start)}
      </button>
      {readOnly ? <div style={{ padding: "4px 6px" }}>{s.text}</div> : <AutoText value={s.text} onChange={(v) => onEdit(s.id, v)} />}
    </div>
  );
});

export default function TranscriptEditor({
  meeting,
  readOnly,
  onChange,
}: {
  meeting: Meeting;
  readOnly?: boolean;
  onChange: (segments: Segment[]) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [loadedChunk, setLoadedChunk] = useState<number | null>(null);
  const urlRef = useRef<string | null>(null);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const play = async (s: Segment) => {
    const el = audio.current;
    if (!el) return;
    if (playing === s.id && !el.paused) {
      el.pause();
      setPlaying(null);
      return;
    }
    const chunk = meeting.chunks.find((c) => s.start >= c.start && s.start < c.start + c.duration + 1) || meeting.chunks[0];
    if (!chunk) return;
    if (loadedChunk !== chunk.index) {
      const blob = await getAudioChunk(meeting.id, chunk.index);
      if (!blob) {
        setMsg("Die klank vir hierdie deel is nie meer op hierdie rekenaar nie.");
        return;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      el.src = urlRef.current;
      setLoadedChunk(chunk.index);
      await new Promise((r) => el.addEventListener("loadedmetadata", r, { once: true }));
    }
    el.currentTime = Math.max(0, s.start - chunk.start - 0.3);
    await el.play().catch(() => {});
    setPlaying(s.id);
  };

  const latest = useRef({ segments: meeting.segments, onChange });
  latest.current = { segments: meeting.segments, onChange };
  const edit = useCallback((id: string, text: string) => {
    const { segments, onChange: cb } = latest.current;
    cb(segments.map((s) => (s.id === id ? { ...s, text } : s)));
  }, []);
  const playRef = useRef<(s: Segment) => void>(() => {});
  const onPlay = useCallback((s: Segment) => playRef.current(s), []);

  playRef.current = play;

  const count = find ? meeting.segments.reduce((n, s) => n + s.text.split(find).length - 1, 0) : 0;
  const replaceAll = () => {
    if (!find) return;
    onChange(meeting.segments.map((s) => ({ ...s, text: s.text.split(find).join(replace) })));
    setMsg(`${count} keer vervang.`);
  };

  const shown = find ? meeting.segments.filter((s) => s.text.includes(find)) : meeting.segments;

  return (
    <div className="stack">
      <div className="card stack" style={{ padding: 16 }}>
        <div className="row">
          <input type="search" placeholder="Soek in die transkripsie (bv. 'n verkeerd gespelde naam)" value={find} onChange={(e) => { setFind(e.target.value); setMsg(""); }} style={{ flex: 2, minWidth: 220 }} />
          {!readOnly && (
            <>
              <input type="text" placeholder="Vervang met…" value={replace} onChange={(e) => setReplace(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
              <button className="btn" disabled={!find || !count} onClick={replaceAll}>Vervang almal</button>
            </>
          )}
        </div>
        {(find || msg) && <div className="muted small">{msg || `${count} keer gevind`}</div>}
        <audio ref={audio} controls style={{ width: "100%" }} onPause={() => setPlaying(null)} />
        <div className="muted small">Klik op 'n tyd om daardie stukkie van die opname te hoor. Klik in die teks om dit reg te maak.</div>
      </div>

      <div className="card" style={{ padding: "10px 16px" }}>
        {shown.length === 0 && <p className="muted">Nog geen teks nie.</p>}
        {shown.map((s) => (
          <Row key={s.id} s={s} playing={playing === s.id} readOnly={readOnly} onPlay={onPlay} onEdit={edit} />
        ))}
      </div>
    </div>
  );
}
