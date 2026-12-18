"use client";
import { useEffect, useState } from "react";
import { getCouples, getMembers, listKerkblaaie, listMeetings, saveMeeting } from "@/lib/db";
import { DAYS, MONTHS, longDate, nextSunday, parseIso } from "@/lib/dates";
import { anniversariesForWeek, birthdaysForWeek, findIssues } from "@/lib/members";
import type { ActionItem, Kerkblad, Meeting, PersonLine } from "@/lib/types";

export default function Dashboard() {
  const sunday = nextSunday();
  const [kb, setKb] = useState<Kerkblad | null | undefined>(undefined);
  const [bdays, setBdays] = useState<PersonLine[]>([]);
  const [annis, setAnnis] = useState<PersonLine[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [issueCount, setIssueCount] = useState(0);
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const load = async () => {
    const [list, members, couples, ms] = await Promise.all([listKerkblaaie(), getMembers(), getCouples(), listMeetings()]);
    setKb(list.find((k) => k.date === sunday) || null);
    setBdays(birthdaysForWeek(members, sunday));
    setAnnis(anniversariesForWeek(couples, sunday));
    setMemberCount(members.length);
    setIssueCount(findIssues(members, couples).length);
    setMeetings(ms);
  };
  useEffect(() => {
    load();
  }, []);

  const open: { m: Meeting; a: ActionItem }[] = meetings.flatMap((m) => (m.actions || []).filter((a) => !a.done).map((a) => ({ m, a })));
  const tick = async (m: Meeting, id: string) => {
    m.actions = (m.actions || []).map((a) => (a.id === id ? { ...a, done: true } : a));
    await saveMeeting(m);
    load();
  };

  const today = new Date();
  const hour = today.getHours();
  const greet = hour < 12 ? "Goeiemôre" : hour < 18 ? "Goeiemiddag" : "Goeienaand";
  const sun = parseIso(sunday);

  return (
    <div className="stack">
      <div className="hero">
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="eyebrow">{DAYS[today.getDay()]} {today.getDate()} {MONTHS[today.getMonth()]}</div>
          <h1>{greet}, Bernice</h1>
          <p>Hierdie week: Sondag {sun.getDate()} {MONTHS[sun.getMonth()]}. Hier is wat gedoen moet word.</p>
        </div>
        <div className="row" style={{ position: "relative", zIndex: 1 }}>
          <a className="btn gold big" href="#/nuut">🎙️ Laai opname op</a>
        </div>
      </div>

      {issueCount > 0 && (
        <a href="#/lidmate" className="card row spread" style={{ textDecoration: "none", color: "inherit", borderColor: "#e3b5ac", background: "#fdf4f2" }}>
          <span>
            <b style={{ color: "var(--danger)" }}>⚠ Lidmaatlys:</b> {issueCount === 1 ? "1 datum moet" : `${issueCount} datums moet`} nagegaan word, anders kom dit
            dalk verkeerd op die kerkblad.
          </span>
          <span className="btn small">Gaan na →</span>
        </a>
      )}

      <div className="grid3">
        <div className="card tile">
          <div className="ic">📰</div>
          <h3>Kerkblad vir Sondag</h3>
          {kb === undefined ? (
            <p className="sub">Laai…</p>
          ) : kb ? (
            <>
              <p className="sub">Begin reeds. Maak klaar, druk en stuur.</p>
              <a className="btn primary" href={`#/kerkblad/${kb.id}`}>Maak oop</a>
            </>
          ) : (
            <>
              <p className="sub">Nog nie gemaak nie. Verjaarsdae, statistieke en datums word vir jou ingevul.</p>
              <a className="btn primary" href={`#/kerkblad/nuut-${sunday}`}>Maak kerkblad</a>
            </>
          )}
        </div>
        <div className="card tile">
          <div className="ic">💬</div>
          <h3>WhatsApp-plakkaat</h3>
          <p className="sub">Die weeklikse tema van die diens, met ’n mooi prent – reg om in die gemeentegroep te deel.</p>
          <a className="btn primary" href="#/whatsapp">Maak plakkaat</a>
        </div>
        <div className="card tile">
          <div className="ic">📝</div>
          <h3>Notules</h3>
          <p className="sub">Finkom, kerkraad en ander vergaderings – van opname tot notule in die El-Flora uitleg.</p>
          <div className="row">
            <a className="btn primary" href="#/nuut">Nuwe notule</a>
            <a className="btn" href="#/vergaderings">Almal</a>
          </div>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>🎂 Verjaarsdae hierdie week</h3>
          <p className="sub">Sondag {longDate(sunday)} tot Saterdag</p>
          {memberCount === 0 ? (
            <p className="small">
              Die lidmaatlys is nog leeg. <a href="#/lidmate">Laai die Excel-lyste</a> een keer op.
            </p>
          ) : bdays.length ? (
            <ul className="mini-list">
              {bdays.map((b) => (
                <li key={b.id}>
                  <span>{b.name}</span>
                  <span className="muted">{b.date}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">Geen hierdie week nie.</p>
          )}
          <h3 style={{ marginTop: 16 }}>💍 Huweliksherdenkings</h3>
          {annis.length ? (
            <ul className="mini-list">
              {annis.map((b) => (
                <li key={b.id}>
                  <span>{b.name}</span>
                  <span className="muted">{b.date}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">Geen hierdie week nie.</p>
          )}
        </div>
        <div className="card">
          <h3>✅ Oop take uit notules</h3>
          <p className="sub">Merk af as dit gedoen is.</p>
          {open.length === 0 ? (
            <p className="small muted">Geen oop take nie.</p>
          ) : (
            <div style={{ maxHeight: 360, overflow: "auto" }}>
              {open.slice(0, 40).map(({ m, a }) => (
                <label key={a.id} className="check">
                  <input type="checkbox" onChange={() => tick(m, a.id)} />
                  <span>
                    {a.action}
                    <br />
                    <small className="muted">
                      {a.who} · {a.when} · {m.title}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
