"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/audio";
import { deleteMeeting, getMeeting, getTemplates, saveMeeting } from "@/lib/db";
import { download, printHtml, safeName, transcriptDocx, transcriptTxt } from "@/lib/export";
import { notuleWordBlob } from "@/lib/notuleDocx";
import { clearJob, runNotule, runTranscription, stopJob, useJob } from "@/lib/jobs";
import type { Meeting, Segment, Template } from "@/lib/types";
import { niceDate, StatusPill } from "./Home";
import { FilePicker } from "./NewMeeting";
import TranscriptEditor from "./TranscriptEditor";

const NotuleEditor = dynamic(() => import("./NotuleEditor"), { ssr: false, loading: () => <div className="page muted">Laai…</div> });

type Tab = "notule" | "transkripsie" | "besonderhede";

export default function MeetingView({ id }: { id: string }) {
  const [m, setM] = useState<Meeting | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [saved, setSaved] = useState<"" | "busy" | "ok">("");
  const job = useJob(id);
  const running = Boolean(job?.running);

  const reload = useCallback(async () => {
    const fresh = await getMeeting(id);
    setM(fresh ?? null);
    return fresh;
  }, [id]);

  useEffect(() => {
    reload().then((x) => setTab((t) => t || (x?.notuleHtml ? "notule" : "transkripsie")));
    getTemplates().then(setTemplates);
  }, [reload]);

  // While work is running, keep the view in step with what is saved
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) {
      wasRunning.current = true;
      const t = setInterval(reload, 2500);
      return () => clearInterval(t);
    }
    if (wasRunning.current) {
      wasRunning.current = false;
      reload().then((x) => x?.notuleHtml && setTab("notule"));
    }
  }, [running, reload]);

  // Debounced saving of her edits (only the fields she changed)
  const pending = useRef<Partial<Meeting>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useCallback(async () => {
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return;
    const fresh = await getMeeting(id);
    if (!fresh) return;
    await saveMeeting({ ...fresh, ...patch });
    setSaved("ok");
  }, [id]);
  const edit = useCallback(
    (patch: Partial<Meeting>) => {
      setM((cur) => (cur ? { ...cur, ...patch } : cur));
      pending.current = { ...pending.current, ...patch };
      setSaved("busy");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush],
  );
  useEffect(() => () => void flush(), [flush]);

  const onNotule = useCallback((notuleHtml: string) => edit({ notuleHtml }), [edit]);
  const onSegments = useCallback((segments: Segment[]) => edit({ segments }), [edit]);

  if (m === undefined) return <p className="muted">Laai…</p>;
  if (m === null)
    return (
      <div className="card empty">
        <p>Hierdie vergadering bestaan nie (meer) op hierdie rekenaar nie.</p>
        <a className="btn" href="#/vergaderings">Terug</a>
      </div>
    );

  const transcribing = running && job?.kind === "transcribe";
  const making = running && job?.kind === "notule";
  const duration = m.chunks.reduce((n, c) => n + c.duration, 0);

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <a href="#/vergaderings" className="small">← Vergaderings</a>
          <h1 className="serif" style={{ margin: "4px 0 0" }}>{m.title || "Vergadering"}</h1>
          <div className="muted small">
            {[niceDate(m.date), m.time, m.place, duration ? `opname ${fmt(duration)}` : ""].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="row">
          <StatusPill m={m} />
          {saved === "busy" && <span className="muted small">Stoor…</span>}
          {saved === "ok" && <span className="muted small">✓ Gestoor</span>}
        </div>
      </div>

      <WorkPanel m={m} />

      <div className="tabs">
        <button className={tab === "notule" ? "on" : ""} onClick={() => setTab("notule")}>Notule</button>
        <button className={tab === "transkripsie" ? "on" : ""} onClick={() => setTab("transkripsie")}>
          Transkripsie {m.segments.length ? "" : "(nog leeg)"}
        </button>
        <button className={tab === "besonderhede" ? "on" : ""} onClick={() => setTab("besonderhede")}>Besonderhede</button>
      </div>

      {tab === "notule" && (
        <div className="stack">
          {m.notuleHtml ? (
            <>
              <div className="row">
                <button
                  className="btn primary"
                  onClick={async () => {
                    const t = templates.find((x) => x.id === m.templateId) || templates[0];
                    download(await notuleWordBlob(m, t), `Notule - ${safeName(m.title)} ${m.date}.docx`);
                  }}
                >
                  ⬇ Laai af as Word
                </button>
                <button className="btn" onClick={() => printHtml(`Notule - ${m.title}`, m.notuleHtml)}>🖨 Druk / stoor as PDF</button>
                <button
                  className="btn"
                  onClick={async () => {
                    const tmp = document.createElement("div");
                    tmp.innerHTML = m.notuleHtml;
                    await navigator.clipboard.write([
                      new ClipboardItem({
                        "text/html": new Blob([m.notuleHtml], { type: "text/html" }),
                        "text/plain": new Blob([tmp.innerText], { type: "text/plain" }),
                      }),
                    ]).catch(() => navigator.clipboard.writeText(tmp.innerText));
                    alert("Gekopieer. Plak dit in Word of ’n e-pos.");
                  }}
                >
                  📋 Kopieer
                </button>
                <span style={{ flex: 1 }} />
                <button
                  className="btn ghost"
                  disabled={running || !m.segments.length}
                  onClick={() => confirm("Maak ’n nuwe notule uit die transkripsie? Jou veranderinge aan die huidige notule sal vervang word.") && runNotule(m.id)}
                >
                  ↻ Maak notule oor
                </button>
              </div>
              <p className="muted small" style={{ margin: 0 }}>
                Dit is ’n konsep. Lees dit deur en maak reg waar nodig – veral name, syfers en alles met [?] of [onduidelik]. Veranderinge word
                outomaties gestoor.
              </p>
              {making ? <p className="notice">Die notule word tans geskryf…</p> : <NotuleEditor html={m.notuleHtml} onChange={onNotule} />}
              {!!m.actions?.length && (
                <div className="card">
                  <h3>✅ Take uit hierdie vergadering</h3>
                  <p className="sub">Dit verskyn ook op die tuisblad totdat dit afgemerk is.</p>
                  {m.actions.map((a) => (
                    <label key={a.id} className={`check ${a.done ? "done" : ""}`}>
                      <input
                        type="checkbox"
                        checked={a.done}
                        onChange={() => edit({ actions: m.actions!.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)) })}
                      />
                      <span>
                        {a.action}
                        <br />
                        <small className="muted">{a.who} · {a.when}</small>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="card empty stack">
              <p className="serif" style={{ fontSize: 20 }}>Nog geen notule nie.</p>
              {m.segments.length && !running ? (
                <div>
                  <button className="btn primary" onClick={() => runNotule(m.id)}>Maak die notule</button>
                </div>
              ) : (
                <p className="muted">Die notule word gemaak sodra die transkripsie klaar is.</p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "transkripsie" && (
        <div className="stack">
          <div className="row">
            <button className="btn" disabled={!m.segments.length} onClick={() => transcriptDocx(m)}>⬇ Word</button>
            <button className="btn" disabled={!m.segments.length} onClick={() => transcriptTxt(m, true)}>⬇ Teks (met tye)</button>
            <button className="btn" disabled={!m.segments.length} onClick={() => transcriptTxt(m, false)}>⬇ Teks (sonder tye)</button>
          </div>
          {transcribing && <p className="notice small">Die transkripsie word nog gemaak; jy kan dit lees maar eers wysig as dit klaar is.</p>}
          <TranscriptEditor meeting={m} readOnly={transcribing} onChange={onSegments} />
        </div>
      )}

      {tab === "besonderhede" && <Details m={m} templates={templates} edit={edit} running={running} />}
    </div>
  );
}

function WorkPanel({ m }: { m: Meeting }) {
  const job = useJob(m.id);
  const [file, setFile] = useState<File | null>(null);

  if (job?.running) {
    return (
      <div className="card stack notice blue">
        <div className="row spread">
          <strong>{job.kind === "transcribe" ? "Besig met die transkripsie…" : "Besig om die notule te skryf…"}</strong>
          <button className="btn small" onClick={() => stopJob(m.id)}>Stop</button>
        </div>
        <div className="progress"><div style={{ width: `${Math.round(job.fraction * 100)}%` }} /></div>
        <div className="small">
          {job.message}
          {job.waiting ? ` (${job.waiting}s)` : ""}
        </div>
        <div className="muted small">
          Hou hierdie bladsy oop en die rekenaar aan. Jy kan intussen ander dele van die app gebruik. ’n Uur se opname neem gewoonlik 10–25 minute.
        </div>
      </div>
    );
  }

  const needsFile = (m.status === "compressing" || m.status === "error") && !m.chunks.length;
  const canResume = m.chunks.length > 0 && m.chunks.some((c) => !c.done);
  const needsNotule = !m.notuleHtml && m.segments.length > 0 && !canResume;
  const message = job?.error || m.statusMessage;

  if (!needsFile && !canResume && !needsNotule && !message) return null;

  return (
    <div className="card stack notice">
      {message && <div><strong>Let wel:</strong> {message}</div>}
      {needsFile && (
        <>
          <div>Die opname moet weer gekies word (die verwerking is onderbreek voordat dit klaar was).</div>
          <FilePicker file={file} onFile={setFile} />
          <div>
            <button className="btn primary" disabled={!file} onClick={() => file && (clearJob(m.id), runTranscription(m, file))}>Begin weer</button>
          </div>
        </>
      )}
      {canResume && (
        <div className="row">
          <span>
            {m.chunks.filter((c) => c.done).length} van {m.chunks.length} dele is klaar getranskribeer.
          </span>
          <button className="btn primary" onClick={() => (clearJob(m.id), runTranscription(m))}>Gaan voort</button>
        </div>
      )}
      {needsNotule && (
        <div className="row">
          <span>Die transkripsie is klaar.</span>
          <button className="btn primary" onClick={() => (clearJob(m.id), runNotule(m.id))}>Maak die notule</button>
        </div>
      )}
      {!needsFile && !canResume && !needsNotule && message && (
        <div>
          <button className="btn small" onClick={async () => { clearJob(m.id); const f = await getMeeting(m.id); if (f) { f.statusMessage = undefined; await saveMeeting(f); location.reload(); } }}>
            Maak toe
          </button>
        </div>
      )}
    </div>
  );
}

function Details({ m, templates, edit, running }: { m: Meeting; templates: Template[]; edit: (p: Partial<Meeting>) => void; running: boolean }) {
  const field = (k: keyof Meeting, label: string, type: "text" | "date" | "time" | "area" = "text", hint?: string) => (
    <label className="field">
      <span>{label}</span>
      {type === "area" ? (
        <textarea value={String(m[k] ?? "")} onChange={(e) => edit({ [k]: e.target.value } as Partial<Meeting>)} />
      ) : (
        <input type={type} value={String(m[k] ?? "")} onChange={(e) => edit({ [k]: e.target.value } as Partial<Meeting>)} />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
  return (
    <div className="stack">
      <div className="card stack">
        <div className="grid2">
          {field("title", "Watter vergadering?")}
          <label className="field">
            <span>Sjabloon</span>
            <select value={m.templateId} onChange={(e) => edit({ templateId: e.target.value })}>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          {field("date", "Datum", "date")}
          {field("time", "Tyd", "time")}
          {field("place", "Plek")}
          {field("chair", "Voorsitter")}
          {field("present", "Teenwoordig", "area")}
          {field("apologies", "Verskonings", "area")}
        </div>
        {field("extraNotes", "Ekstra inligting vir die notule", "area", "Bv. agendapunte of wie watter verslag gelewer het.")}
        <p className="muted small" style={{ margin: 0 }}>
          As jy hier iets verander, druk daarna “Maak notule oor” op die Notule-blad om dit in die notule te kry.
        </p>
      </div>
      <div className="card row spread">
        <div className="muted small">Oorspronklike lêer: {m.fileName || "—"}</div>
        <button
          className="btn danger"
          disabled={running}
          onClick={async () => {
            if (!confirm("Skrap hierdie vergadering, die transkripsie, notule en klank van hierdie rekenaar? Dit kan nie ontdoen word nie.")) return;
            await deleteMeeting(m.id);
            window.location.hash = "/vergaderings";
          }}
        >
          Skrap vergadering
        </button>
      </div>
    </div>
  );
}
