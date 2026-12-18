"use client";
import { useEffect, useState } from "react";
import { listMeetings } from "@/lib/db";
import { useJob } from "@/lib/jobs";
import type { Meeting } from "@/lib/types";

export function StatusPill({ m }: { m: Meeting }) {
  const job = useJob(m.id);
  if (job?.running) return <span className="pill warn">Besig…</span>;
  switch (m.status) {
    case "ready":
      return <span className="pill ok">Notule gereed</span>;
    case "transcribed":
      return <span className="pill">Transkripsie gereed</span>;
    case "compressing":
    case "transcribing":
    case "generating":
      return <span className="pill warn">Onderbreek – gaan voort</span>;
    default:
      return <span className="pill err">Probleem</span>;
  }
}

export function niceDate(d: string) {
  if (!d) return "";
  return new Date(d + "T12:00:00").toLocaleDateString("af-ZA", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

export default function Home() {
  const [items, setItems] = useState<Meeting[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    listMeetings().then(setItems);
    const t = setInterval(() => listMeetings().then(setItems), 4000);
    return () => clearInterval(t);
  }, []);

  const shown = (items || []).filter((m) => !q || `${m.title} ${m.date} ${m.place}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h1 className="serif" style={{ margin: 0 }}>Vergaderings</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Laai 'n opname op en kry 'n transkripsie en konsepnotule.</p>
        </div>
        <a className="btn primary big" href="#/nuut">+ Nuwe vergadering</a>
      </div>

      <div className="card">
        {items === null ? (
          <p className="muted">Laai…</p>
        ) : items.length === 0 ? (
          <div className="empty stack">
            <p style={{ fontSize: 20 }} className="serif">Nog geen vergaderings nie.</p>
            <p className="muted">Begin deur die opname van 'n vergadering op te laai.</p>
            <div>
              <a className="btn primary" href="#/nuut">Laai my eerste opname op</a>
            </div>
          </div>
        ) : (
          <>
            {items.length > 6 && (
              <input type="search" placeholder="Soek…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }} />
            )}
            <ul className="list">
              {shown.map((m) => (
                <li key={m.id}>
                  <div>
                    <a className="title" href={`#/v/${m.id}`}>{m.title || "Vergadering"}</a>
                    <div className="muted small">{[niceDate(m.date), m.place].filter(Boolean).join(" · ")}</div>
                  </div>
                  <StatusPill m={m} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p className="muted small">
        Alles word net op hierdie rekenaar in die blaaier gestoor. Maak gereeld 'n rugsteun onder <a href="#/instellings">Instellings</a>.
      </p>
    </div>
  );
}
