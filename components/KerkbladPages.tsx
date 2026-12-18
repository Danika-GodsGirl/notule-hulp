"use client";
import { useLayoutEffect, useRef } from "react";
import { coverDate } from "@/lib/dates";
import type { Advert, Church, Kerkblad, PersonLine } from "@/lib/types";

// Shrinks the text of a page a little at a time until everything fits on the A4 page.
function useFit(deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let s = 1;
    el.style.setProperty("--k", "1");
    for (let i = 0; i < 14 && el.scrollHeight > el.clientHeight + 1; i++) {
      s -= 0.04;
      el.style.setProperty("--k", String(s));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

const fs = (px: number) => `calc(${px}px * var(--k, 1))`;

function Lines({ rows, none = "Geen" }: { rows: PersonLine[]; none?: string }) {
  const filled = rows.filter((r) => r.name.trim());
  if (!filled.length) return <div className="kb-none" style={{ fontSize: fs(13) }}>{none.toUpperCase()}</div>;
  const hasDate = filled.some((r) => r.date);
  return (
    <table className="kb-lines" style={{ fontSize: fs(13) }}>
      <tbody>
        {filled.map((r) => (
          <tr key={r.id}>
            <td>{r.name}</td>
            {hasDate && <td className="d">{r.date}</td>}
            <td className="p">{r.phone}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Cover({ k, c }: { k: Kerkblad; c: Church }) {
  return (
    <div className="kb-page">
      <div className="kb-cover-img" style={{ backgroundImage: `url(${k.coverImage})` }} />
      <div className="kb-cover-veil" />
      <div className="kb-frame" />
      <div className="kb-cover">
        <div className="kb-date">{coverDate(k.date)}</div>
        <div className="kb-minister">
          <span>{c.minister}</span>
          <span>{c.ministerPhone}</span>
        </div>
        <div className="kb-title">{c.coverTitle}</div>
        <div className="kb-cover-foot">
          <div className="vis">{c.vision}</div>
          <div className="tiny">(Elflora visie)</div>
          <div className="blk">{c.mission} <span className="tiny">(Elflora missie)</span></div>
          <div className="blk">
            Skriba
            <br />
            {c.scribe}
            <br />
            {c.scribePhone}
          </div>
          <div className="blk">
            Kerkkantoor
            <br />
            {c.officeName}
            <br />
            E-pos: {c.officeEmail}
            <br />
            {c.officePhone}
          </div>
          <div className="blk">{c.address}</div>
        </div>
      </div>
    </div>
  );
}

export function LiturgyPage({ k }: { k: Kerkblad }) {
  const ref = useFit([k.liturgy, k.liturgyTitle]);
  return (
    <div className="kb-page">
      <div className="kb-frame" />
      <div className="kb-liturgy" ref={ref} style={{ fontSize: fs(14) }}>
        <div className="it" style={{ whiteSpace: "pre-line" }}>{k.liturgyTitle}</div>
        {k.liturgy.map((l) =>
          l.long ? (
            <div key={l.id} className="it long">
              <div>{l.label}</div>
              {l.value && <div style={{ fontWeight: 600, marginTop: 6, whiteSpace: "pre-line" }}>{l.value}</div>}
            </div>
          ) : (
            <div key={l.id} className="it" style={{ whiteSpace: "pre-line" }}>
              {[l.label, l.value].filter((x) => x && x.trim()).join(" ")}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export function InfoPage({ k, bg }: { k: Kerkblad; bg: string }) {
  const ref = useFit([k.prayer, k.birthdays, k.anniversaries, k.dates, k.statsCur, k.statsPrev, k.page3Extra]);
  const S = k.statsPrev, C = k.statsCur;
  const rows: [string, string, string, string?][] = [
    ["TOTALE KYKE", S.totalViews, C.totalViews, k.statsPeriod],
    ["SHARES", S.shares, C.shares],
    ["KYKERS IN SUID-AFRIKA", S.saViewers, C.saViewers],
    ["TOTALE INTEKENAARS", S.subscribers, C.subscribers, "(wat gereeld/permanent kyk)"],
    ["KYKE (SA)", S.saPct, C.saPct],
    ["KYKE (USA)", S.usaPct, C.usaPct],
  ];
  const H = ({ t }: { t: string }) => <div className="kb-h" style={{ fontSize: fs(56) }}>{t}</div>;
  return (
    <div className="kb-page">
      <div className="kb-bg" style={{ backgroundImage: `url(${bg})` }} />
      <div className="kb-frame" />
      <div className="kb-content" ref={ref} style={{ overflow: "hidden" }}>
        <H t="Gebedsversoeke" />
        <Lines rows={k.prayer} />
        <H t="Verjaarsdae" />
        <Lines rows={k.birthdays} />
        <H t="Huweliksherdenkings" />
        <Lines rows={k.anniversaries} />
        <H t="Aanlynerediens Statistieke" />
        <table className="kb-stats" style={{ fontSize: fs(12.5) }}>
          <thead>
            <tr>
              <th />
              <th>VORIGE</th>
              <th>HUIDIGE</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(([a, b, c, d]) => (
              <tr key={a}>
                <td>{a}</td>
                <td className="n">{b}</td>
                <td className="n">{c}</td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <H t="Volgende datums om te onthou" />
        <table className="kb-lines" style={{ fontSize: fs(13) }}>
          <tbody>
            {k.dates
              .filter((d) => d.what.trim())
              .map((d) => (
                <tr key={d.id}>
                  <td>{d.what}</td>
                  <td className="d">{d.when}</td>
                  <td className="p">{d.time}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {k.page3Extra.trim() && <div className="kb-msg" style={{ fontSize: fs(12.5), marginTop: 14 }}>{k.page3Extra}</div>}
      </div>
    </div>
  );
}

function adGrid(n: number): React.CSSProperties {
  if (n <= 1) return { gridTemplateColumns: "1fr", gridTemplateRows: "1fr" };
  if (n === 2) return { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr" };
  if (n <= 4) return { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" };
  return { gridTemplateColumns: "1fr 1fr 1fr", gridTemplateRows: "1fr 1fr" };
}

export function AdsPage({ k, c, ads, bg }: { k: Kerkblad; c: Church; ads: Advert[]; bg: string }) {
  const chosen = k.adIds.map((id) => ads.find((a) => a.id === id)).filter(Boolean).slice(0, 6) as Advert[];
  return (
    <div className="kb-page">
      <div className="kb-bg" style={{ backgroundImage: `url(${bg})` }} />
      <div className="kb-frame" />
      <div className="kb-content" style={{ padding: "8px 8px 18px" }}>
        {chosen.length > 0 && (
          <div className="kb-ads" style={{ ...adGrid(chosen.length), flex: "1 1 auto", minHeight: 0 }}>
            {chosen.map((a) => (
              <img key={a.id} src={a.src} alt={a.name} />
            ))}
          </div>
        )}
        <div style={{ marginTop: "auto", flex: "none", paddingTop: 10 }}>
          <div className="kb-h">Bankbesonderhede</div>
          <div className="kb-bank">
            <span>Rekening name:</span>
            <span>{c.bankAccountName}</span>
            <span>Bank:</span>
            <span>{c.bankName}</span>
            <span>Rekening nommer:</span>
            <span>{c.bankAccount}</span>
            <span>Takkode:</span>
            <span>{c.bankBranch}</span>
          </div>
          <div style={{ textAlign: "center", fontWeight: 700, fontSize: 14, marginTop: 16 }}>{c.bankNote}</div>
        </div>
      </div>
    </div>
  );
}

export default function KerkbladPages({ k, c, ads }: { k: Kerkblad; c: Church; ads: Advert[] }) {
  const bg = "/kerkblad/agtergrond.jpg";
  return (
    <>
      <Cover k={k} c={c} />
      <LiturgyPage k={k} />
      <InfoPage k={k} bg={bg} />
      <AdsPage k={k} c={c} ads={ads} bg={bg} />
    </>
  );
}
