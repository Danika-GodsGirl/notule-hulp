"use client";
import { useEffect, useRef, useState } from "react";
import { getTemplates, newId, saveMeeting } from "@/lib/db";
import { runTranscription } from "@/lib/jobs";
import type { Meeting, Template } from "@/lib/types";

export function sizeText(bytes: number) {
  if (bytes > 1e9) return (bytes / 1e9).toFixed(2) + " GB";
  return Math.max(1, Math.round(bytes / 1e6)) + " MB";
}

export function FilePicker({ file, onFile }: { file: File | null; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={`dropzone ${over ? "over" : ""}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
    >
      <input
        ref={input}
        type="file"
        accept="audio/*,video/*,.m4a,.mp3,.wav,.aac,.amr,.3gp,.ogg,.opus,.mp4,.mov,.wma,.flac"
        hidden
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      {file ? (
        <>
          <strong>🎙️ {file.name}</strong>
          <div className="muted">{sizeText(file.size)} · klik om ’n ander lêer te kies</div>
        </>
      ) : (
        <>
          <strong>Kies die opname</strong>
          <div className="muted">Klik hier of sleep die lêer hierheen. Enige grootte, ook groter as 1 GB.</div>
        </>
      )}
    </div>
  );
}

export default function NewMeeting() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const today = new Date();
  const [f, setF] = useState({
    title: "",
    date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
    time: "",
    place: "",
    templateId: "",
    chair: "",
    present: "",
    apologies: "",
    extraNotes: "",
  });
  useEffect(() => {
    getTemplates().then((t) => {
      setTemplates(t);
      const first = t[0];
      if (first) setF((x) => ({ ...x, templateId: first.id, title: first.name, time: first.defaultTime, place: first.defaultPlace, present: first.defaultPresent }));
    });
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  const start = async () => {
    if (!file) return;
    setBusy(true);
    const m: Meeting = {
      id: newId(),
      ...f,
      fileName: file.name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      status: "compressing",
      chunks: [],
      segments: [],
      notuleHtml: "",
    };
    await saveMeeting(m);
    runTranscription(m, file); // keeps running in the background
    window.location.hash = `/v/${m.id}`;
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Notules</div>
          <h1>Nuwe vergadering</h1>
        </div>
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>1. Die opname</h3>
        <FilePicker file={file} onFile={setFile} />
        <p className="muted small" style={{ margin: 0 }}>
          Tip: stuur die opname van die foon na die rekenaar (bv. via WhatsApp-web, e-pos of ’n kabel) en laai dit hier op. Die rekenaar maak die
          lêer self kleiner; die oorspronklike word nie opgelaai nie.
        </p>
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>2. Besonderhede</h3>
        <div className="grid2">
          <label className="field">
            <span>Watter vergadering?</span>
            <input type="text" value={f.title} onChange={set("title")} placeholder="bv. Kerkraadsvergadering" />
          </label>
          <label className="field">
            <span>Sjabloon</span>
            <select
              value={f.templateId}
              onChange={(e) => {
                const t = templates.find((x) => x.id === e.target.value);
                if (t) setF({ ...f, templateId: t.id, title: t.name, time: t.defaultTime, place: t.defaultPlace, present: t.defaultPresent });
              }}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Datum</span>
            <input type="date" value={f.date} onChange={set("date")} />
          </label>
          <label className="field">
            <span>Tyd</span>
            <input type="text" value={f.time} onChange={set("time")} placeholder="bv. 12h30" />
          </label>
          <label className="field">
            <span>Plek</span>
            <input type="text" value={f.place} onChange={set("place")} placeholder="bv. Konsistorie" />
          </label>
          <label className="field">
            <span>Voorsitter</span>
            <input type="text" value={f.chair} onChange={set("chair")} placeholder="bv. Ds. …" />
          </label>
          <label className="field">
            <span>Teenwoordig</span>
            <textarea rows={5} value={f.present} onChange={set("present")} placeholder="Een naam per reël" />
          </label>
          <label className="field">
            <span>Verskonings</span>
            <textarea value={f.apologies} onChange={set("apologies")} placeholder="Opsioneel" />
          </label>
        </div>
        <label className="field">
          <span>Enigiets anders wat die notule moet weet?</span>
          <textarea value={f.extraNotes} onChange={set("extraNotes")} placeholder="bv. die agendapunte, of 'Br. Jan het die tesourie-verslag gelewer'" />
          <small>Opsioneel – hoe meer hier staan, hoe beter word die notule.</small>
        </label>
      </div>

      <div className="sticky-actions row">
        <button className="btn primary big" disabled={!file || busy} onClick={start}>
          {busy ? "Begin…" : "Begin – maak transkripsie en notule"}
        </button>
        <a className="btn ghost" href="#/vergaderings">Kanselleer</a>
      </div>
    </div>
  );
}
