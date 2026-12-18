"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCouples, getMembers, newId, saveCouples, saveMembers } from "@/lib/db";
import { MONTHS } from "@/lib/dates";
import { findIssues, importExcel } from "@/lib/members";
import { download } from "@/lib/export";
import type { Couple, Member } from "@/lib/types";

type Tab = "verjaar" | "huwelik";

const monthOf = (s: string) => Number(s.slice(5, 7));
const dayOf = (s: string) => Number(s.slice(8, 10));

export default function Members() {
  const [tab, setTab] = useState<Tab>("verjaar");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [couples, setCouples] = useState<Couple[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    getMembers().then(setMembers);
    getCouples().then(setCouples);
  }, []);

  const persist = (m: Member[] | null, c: Couple[] | null) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (m) saveMembers(m);
      if (c) saveCouples(c);
    }, 400);
  };
  const setM = (m: Member[]) => {
    setMembers(m);
    persist(m, null);
  };
  const setC = (c: Couple[]) => {
    setCouples(c);
    persist(null, c);
  };

  const onImport = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const r = await importExcel(Array.from(files));
      if (!r.members.length && !r.couples.length) {
        setMsg(["Geen name in die lêer(s) gevind nie. Die lys moet kolomme ‘Van’ en ‘Noemnaam’ hê."]);
        return;
      }
      const hasData = (members?.length || 0) + couples.length > 0;
      const replace = !hasData || confirm("Vervang die huidige lys met hierdie lys? (Kies Kanselleer om net nuwe name by te voeg.)");
      let m = r.members, c = r.couples;
      if (!replace) {
        const keyM = (x: Member) => `${x.firstName}|${x.lastName}`.toLowerCase();
        const keyC = (x: Couple) => `${x.names}|${x.lastName}`.toLowerCase();
        const haveM = new Set((members || []).map(keyM)), haveC = new Set(couples.map(keyC));
        m = [...(members || []), ...r.members.filter((x) => !haveM.has(keyM(x)))];
        c = [...couples, ...r.couples.filter((x) => !haveC.has(keyC(x)))];
      }
      setMembers(m);
      setCouples(c);
      await saveMembers(m);
      await saveCouples(c);
      setMsg([`✓ ${r.members.length} verjaarsdae en ${r.couples.length} huweliksherdenkings ingelees.`, ...r.warnings]);
    } catch (e) {
      setMsg([(e as Error).message || "Kon nie die lêer lees nie."]);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const exportExcel = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([["Van", "Noemnaam", "Geb Dat", "Selfoon"], ...(members || []).map((m) => [m.lastName, m.firstName, m.birthday.replace(/-/g, "/"), m.phone])]),
      "Verjaarsdae",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([["Van", "Name", "Datum", "Selfoon"], ...couples.map((c) => [c.lastName, c.names, c.weddingDate.split("-").reverse().join("/"), c.phone])]),
      "Huweliksherdenkings",
    );
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    download(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "Lidmate El-Flora.xlsx");
  };

  const issues = useMemo(() => findIssues(members || [], couples), [members, couples]);
  const issueIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);

  const shownM = useMemo(
    () =>
      (members || [])
        .filter((m) => !onlyIssues || issueIds.has(m.id))
        .filter((m) => !q || `${m.firstName} ${m.lastName}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => monthOf(a.birthday) - monthOf(b.birthday) || dayOf(a.birthday) - dayOf(b.birthday)),
    [members, q, onlyIssues, issueIds],
  );
  const shownC = useMemo(
    () =>
      couples
        .filter((c) => !onlyIssues || issueIds.has(c.id))
        .filter((c) => !q || `${c.names} ${c.lastName}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => monthOf(a.weddingDate) - monthOf(b.weddingDate) || dayOf(a.weddingDate) - dayOf(b.weddingDate)),
    [couples, q, onlyIssues, issueIds],
  );

  const updM = (id: string, p: Partial<Member>) => setM((members || []).map((m) => (m.id === id ? { ...m, ...p } : m)));
  const updC = (id: string, p: Partial<Couple>) => setC(couples.map((c) => (c.id === id ? { ...c, ...p } : c)));

  if (members === null) return <p className="muted">Laai…</p>;

  let lastMonth = 0;
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Lidmate</div>
          <h1>Verjaarsdae & herdenkings</h1>
          <p>Hierdie lys vul die kerkblad elke week outomaties in. Voeg nuwe lidmate hier by sodat dit altyd op datum bly.</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? "Lees…" : "⬆ Laai Excel-lys"}
          </button>
          <input ref={fileRef} type="file" multiple accept=".xlsx,.xls,.csv" hidden onChange={(e) => onImport(e.target.files)} />
          <button className="btn" onClick={exportExcel} disabled={!members.length && !couples.length}>⬇ Stoor as Excel</button>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="card stack" style={{ borderColor: "#e3b5ac", background: "#fdf4f2" }}>
          <div className="row spread">
            <h3 style={{ color: "var(--danger)" }}>⚠ {issues.length === 1 ? "1 inskrywing moet" : `${issues.length} inskrywings moet`} nagegaan word</h3>
            <button className={`btn small ${onlyIssues ? "primary" : ""}`} onClick={() => setOnlyIssues(!onlyIssues)}>
              {onlyIssues ? "Wys almal" : "Wys net dié"}
            </button>
          </div>
          <p className="sub" style={{ margin: 0 }}>
            Hierdie datums is onduidelik of ontbreek in die Excel-lys. Tik die regte datum in – die waarskuwing verdwyn dan vanself. As die datum reeds reg is, druk “Reg so”.
          </p>
          <ul className="mini-list">
            {issues.map((i) => (
              <li key={i.id}>
                <span>
                  <b>{i.name}</b> – {i.text}
                </span>
                <button
                  className="btn small ghost"
                  onClick={() => {
                    setTab(i.kind === "member" ? "verjaar" : "huwelik");
                    setOnlyIssues(true);
                    setQ("");
                  }}
                >
                  Maak reg →
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {msg.length > 0 && (
        <div className="notice small">
          {msg.map((m, i) => (
            <div key={i}>{m}</div>
          ))}
        </div>
      )}

      {members.length === 0 && couples.length === 0 && (
        <div className="card empty stack">
          <p className="serif" style={{ fontSize: 22, margin: 0 }}>Begin deur die lidmaatlyste op te laai</p>
          <p className="muted">
            Kies die Excel-lêers met die verjaarsdae (bv. <b>FEB_26.xlsx</b>) en die huweliksdatums (bv. <b>huweliksdatum_26.xlsx</b>) – albei tegelyk is reg.
            Die lyste bly net op hierdie rekenaar.
          </p>
          <div>
            <button className="btn primary big" onClick={() => fileRef.current?.click()}>⬆ Kies die Excel-lêers</button>
          </div>
        </div>
      )}

      <div className="tabs">
        <button className={tab === "verjaar" ? "on" : ""} onClick={() => setTab("verjaar")}>🎂 Verjaarsdae ({members.length})</button>
        <button className={tab === "huwelik" ? "on" : ""} onClick={() => setTab("huwelik")}>💍 Huweliksherdenkings ({couples.length})</button>
      </div>

      <div className="row">
        <input type="search" placeholder="Soek ’n naam…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        {tab === "verjaar" ? (
          <button className="btn primary" onClick={() => { setM([{ id: newId(), firstName: "", lastName: "", birthday: "", phone: "", active: true }, ...members]); setQ(""); }}>
            + Nuwe lidmaat
          </button>
        ) : (
          <button className="btn primary" onClick={() => { setC([{ id: newId(), names: "", lastName: "", weddingDate: "", phone: "", active: true }, ...couples]); setQ(""); }}>
            + Nuwe egpaar
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 12, overflowX: "auto" }}>
        {tab === "verjaar" ? (
          <table className="mtable">
            <thead>
              <tr>
                <th>Noemnaam</th>
                <th>Van</th>
                <th>Geboortedatum</th>
                <th>Selfoon</th>
                <th title="Wys op die kerkblad">Kerkblad</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shownM.map((m) => {
                const mo = monthOf(m.birthday);
                const head = mo && mo !== lastMonth && !q ? ((lastMonth = mo), true) : false;
                return [
                  head && (
                    <tr key={m.id + "h"}>
                      <td colSpan={6} style={{ paddingTop: 14, fontWeight: 700, color: "var(--gold)" }}>{MONTHS[mo - 1]}</td>
                    </tr>
                  ),
                  <tr key={m.id} className={m.active ? "" : "off"}>
                    <td>
                      <input type="text" value={m.firstName} onChange={(e) => updM(m.id, { firstName: e.target.value })} />
                      {(m.note || (!m.birthday && m.active)) && (
                        <div className="small error" style={{ marginTop: 4 }}>
                          ⚠ {m.note || "Die geboortedatum ontbreek."}{" "}
                          {m.note && <button className="btn small ghost" onClick={() => updM(m.id, { note: undefined })}>Reg so</button>}
                        </div>
                      )}
                    </td>
                    <td><input type="text" value={m.lastName} onChange={(e) => updM(m.id, { lastName: e.target.value })} /></td>
                    <td><input type="date" value={m.birthday.startsWith("0000") ? "" : m.birthday} onChange={(e) => updM(m.id, { birthday: e.target.value, note: undefined })} /></td>
                    <td><input type="tel" value={m.phone} onChange={(e) => updM(m.id, { phone: e.target.value })} /></td>
                    <td style={{ textAlign: "center" }}><input type="checkbox" checked={m.active} onChange={(e) => updM(m.id, { active: e.target.checked })} /></td>
                    <td><button className="btn small ghost danger" title="Verwyder" onClick={() => confirm(`Verwyder ${m.firstName} ${m.lastName}?`) && setM(members.filter((x) => x.id !== m.id))}>✕</button></td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        ) : (
          <table className="mtable">
            <thead>
              <tr>
                <th>Name (man eerste)</th>
                <th>Van</th>
                <th>Troudatum</th>
                <th>Selfoon</th>
                <th>Kerkblad</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shownC.map((c) => (
                <tr key={c.id} className={c.active ? "" : "off"}>
                  <td>
                    <input type="text" value={c.names} onChange={(e) => updC(c.id, { names: e.target.value })} placeholder="bv. Danie en Ann" />
                    {(c.note || (!c.weddingDate && c.active)) && (
                      <div className="small error" style={{ marginTop: 4 }}>
                        ⚠ {c.note || "Die troudatum ontbreek."}{" "}
                        {c.note && <button className="btn small ghost" onClick={() => updC(c.id, { note: undefined })}>Reg so</button>}
                      </div>
                    )}
                  </td>
                  <td><input type="text" value={c.lastName} onChange={(e) => updC(c.id, { lastName: e.target.value })} /></td>
                  <td><input type="date" value={c.weddingDate.startsWith("0000") ? "" : c.weddingDate} onChange={(e) => updC(c.id, { weddingDate: e.target.value, note: undefined })} /></td>
                  <td><input type="tel" value={c.phone} onChange={(e) => updC(c.id, { phone: e.target.value })} /></td>
                  <td style={{ textAlign: "center" }}><input type="checkbox" checked={c.active} onChange={(e) => updC(c.id, { active: e.target.checked })} /></td>
                  <td><button className="btn small ghost danger" title="Verwyder" onClick={() => confirm(`Verwyder ${c.names} ${c.lastName}?`) && setC(couples.filter((x) => x.id !== c.id))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="muted small">
        Haal die merkie by “Kerkblad” af vir iemand wat nie (meer) op die kerkblad moet verskyn nie, bv. as hulle oorlede is of die gemeente verlaat het.
      </p>
    </div>
  );
}
