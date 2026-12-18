"use client";
import { useEffect, useState } from "react";
import { listKerkblaaie } from "@/lib/db";
import { longDate, nextSunday } from "@/lib/dates";
import type { Kerkblad } from "@/lib/types";

export default function KerkbladList() {
  const [items, setItems] = useState<Kerkblad[] | null>(null);
  const [date, setDate] = useState(nextSunday());
  useEffect(() => {
    listKerkblaaie().then(setItems);
  }, []);
  const exists = items?.find((k) => k.date === date);
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Kerkblad</div>
          <h1>Weeklikse kerkblad</h1>
          <p>Dieselfde uitleg as altyd – verjaarsdae, huweliksherdenkings, YouTube-syfers en datums word vir jou ingevul.</p>
        </div>
      </div>
      <div className="card row spread">
        <div className="row">
          <label className="field" style={{ minWidth: 200 }}>
            <span>Vir watter Sondag?</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        {exists ? (
          <a className="btn primary big" href={`#/kerkblad/${exists.id}`}>Maak oop</a>
        ) : (
          <a className="btn primary big" href={`#/kerkblad/nuut-${date}`}>+ Maak kerkblad</a>
        )}
      </div>
      <div className="card">
        <h3>Vorige kerkblaaie</h3>
        {items === null ? (
          <p className="muted">Laai…</p>
        ) : items.length === 0 ? (
          <p className="muted small">Nog geen. Die eerste een begin met die liturgie van 13 Desember as voorbeeld; daarna begin elke nuwe kerkblad met verlede week s’n.</p>
        ) : (
          <ul className="list">
            {items.map((k) => (
              <li key={k.id}>
                <a className="title" href={`#/kerkblad/${k.id}`}>Sondag {longDate(k.date)}</a>
                <span className="muted small">{k.liturgy.find((l) => /skriflesing/i.test(l.label))?.value || ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
