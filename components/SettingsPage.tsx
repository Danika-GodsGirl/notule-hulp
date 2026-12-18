"use client";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_CHURCH, exportBackup, getChurch, getSettings, getTemplates, importBackup, newId, saveChurch, saveSettings, saveTemplates } from "@/lib/db";
import { download } from "@/lib/export";
import { DEFAULT_TEMPLATES } from "@/lib/templates";
import type { Church, Settings, Template } from "@/lib/types";

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [c, setC] = useState<Church | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSettings().then(setS);
    getChurch().then(setC);
    getTemplates().then(setTemplates);
  }, []);

  const updS = (p: Partial<Settings>) => {
    const n = { ...s!, ...p };
    setS(n);
    saveSettings(n);
  };
  const updC = (p: Partial<Church>) => {
    const n = { ...c!, ...p };
    setC(n);
    saveChurch(n);
  };
  const updT = (n: Template[]) => {
    setTemplates(n);
    saveTemplates(n);
  };

  if (!s || !c) return <p className="muted">Laai…</p>;

  const cf = (k: keyof Church, label: string, area = false) => (
    <label className="field" key={k}>
      <span>{label}</span>
      {area ? <textarea rows={3} value={c[k]} onChange={(e) => updC({ [k]: e.target.value })} /> : <input type="text" value={c[k]} onChange={(e) => updC({ [k]: e.target.value })} />}
    </label>
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Instellings</div>
          <h1>Instellings</h1>
        </div>
      </div>

      <details className="sec" open>
        <summary>⛪ Gemeente (voorblad en bankbesonderhede van die kerkblad)</summary>
        <div className="stack">
          <div className="grid2">
            {cf("minister", "Leraar")}
            {cf("ministerPhone", "Leraar se nommer")}
            {cf("scribe", "Skriba")}
            {cf("scribePhone", "Skriba se nommer")}
            {cf("officeName", "Kerkkantoor")}
            {cf("officePhone", "Kerkkantoor se nommer")}
            {cf("officeEmail", "E-pos")}
            {cf("address", "Adres")}
          </div>
          {cf("coverTitle", "Naam op die voorblad (een woord per reël)", true)}
          {cf("vision", "Visie", true)}
          {cf("mission", "Missie")}
          <div className="grid2">
            {cf("bankAccountName", "Rekening naam")}
            {cf("bankName", "Bank")}
            {cf("bankAccount", "Rekening nommer")}
            {cf("bankBranch", "Takkode")}
          </div>
          {cf("bankNote", "Reël onder die bankbesonderhede")}
          <div>
            <button className="btn small ghost" onClick={() => confirm("Herstel die oorspronklike El-Flora besonderhede?") && (setC(DEFAULT_CHURCH), saveChurch(DEFAULT_CHURCH))}>Herstel oorspronklike</button>
          </div>
        </div>
      </details>

      <details className="sec">
        <summary>📺 YouTube</summary>
        <div className="stack">
          <div className="grid2">
            {cf("youtube", "Kanaal (@naam)")}
            {cf("statsPeriodStart", "Statistieke tel sedert (bv. JUN 26)")}
          </div>
          <p className="muted small">
            Die kerkblad haal die totale kyke en intekenaars elke week self van hierdie kanaal af, sodra die YouTube-sleutel op Vercel ingestel is.
          </p>
        </div>
      </details>

      <details className="sec">
        <summary>🎙️ Woordelys vir die transkripsie</summary>
        <div className="stack">
          <textarea
            rows={4}
            value={s.vocabulary}
            onChange={(e) => updS({ vocabulary: e.target.value })}
            placeholder="bv. Dr Gerhard Nel, Christelle Pretorius, Casper Cloete, Thom Bosch, kerkraad, konsistorie, Finkom, Ringsvisitasie, Horison, pastorie"
          />
          <p className="muted small">Name en woorde wat die transkripsie reg moet spel. Hou dit kort – die belangrikste ±50 woorde.</p>
        </div>
      </details>

      <details className="sec">
        <summary>📝 Notule-sjablone</summary>
        <div className="stack">
          <p className="muted small">
            Elke vergadering kry dieselfde uitleg as die Finkom-notule van November 2026 (embleem bo, aksielys met tabelle, ondertekening). Hier stel jy die
            vaste agendapunte en die standaard-besonderhede van elke soort vergadering.
          </p>
          {templates.map((t) => (
            <div key={t.id} className="card" style={{ boxShadow: "none", padding: 14 }}>
              <div className="row spread">
                <b>{t.name}</b>
                <div className="row">
                  <button className="btn small" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Maak toe" : "Wysig"}</button>
                  {templates.length > 1 && (
                    <button className="btn small ghost danger" onClick={() => confirm(`Skrap “${t.name}”?`) && updT(templates.filter((x) => x.id !== t.id))}>Skrap</button>
                  )}
                </div>
              </div>
              {open === t.id && <TemplateEditor t={t} onChange={(p) => updT(templates.map((x) => (x.id === t.id ? { ...x, ...p } : x)))} />}
            </div>
          ))}
          <div className="row">
            <button
              className="btn small"
              onClick={() => {
                const t: Template = { ...DEFAULT_TEMPLATES[2], id: newId(), name: "Nuwe vergadering" };
                updT([...templates, t]);
                setOpen(t.id);
              }}
            >
              + Nuwe soort vergadering
            </button>
            <button className="btn small ghost" onClick={() => confirm("Herstel die oorspronklike sjablone?") && updT(DEFAULT_TEMPLATES)}>Herstel oorspronklike</button>
          </div>
        </div>
      </details>

      <details className="sec">
        <summary>💾 Rugsteun</summary>
        <div className="stack">
          <p className="muted small">
            Alles word net in hierdie blaaier op hierdie rekenaar gestoor. Maak gereeld ’n rugsteun (bv. op OneDrive of ’n geheuestokkie) – daarmee kan jy ook
            alles na ’n ander rekenaar skuif. Die klank van opnames is nie in die rugsteun nie.
          </p>
          <div className="row">
            <button
              className="btn primary"
              onClick={async () =>
                download(new Blob([JSON.stringify(await exportBackup())], { type: "application/json" }), `Notule-Hulp rugsteun ${new Date().toISOString().slice(0, 10)}.json`)
              }
            >
              ⬇ Maak rugsteun
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>⬆ Herstel uit rugsteun</button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  await importBackup(JSON.parse(await f.text()));
                  alert("Rugsteun herstel.");
                  location.reload();
                } catch (err) {
                  alert((err as Error).message || "Kon nie herstel nie.");
                }
              }}
            />
          </div>
        </div>
      </details>
    </div>
  );
}

function TemplateEditor({ t, onChange }: { t: Template; onChange: (p: Partial<Template>) => void }) {
  const secs = t.sections;
  const setSec = (i: number, p: Partial<Template["sections"][number]>) => onChange({ sections: secs.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const move = (i: number, d: number) => {
    const n = [...secs];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    onChange({ sections: n });
  };
  const f = (k: "name" | "docTitle" | "footerTitle" | "defaultTime" | "defaultPlace", label: string) => (
    <label className="field">
      <span>{label}</span>
      <input type="text" value={t[k]} onChange={(e) => onChange({ [k]: e.target.value })} />
    </label>
  );
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="grid2">
        {f("name", "Naam in die app")}
        {f("footerTitle", "Voetskrif (bv. FINANSIELE VERGADERING)")}
      </div>
      {f("docTitle", "Titel bo-aan die notule")}
      <div className="grid2">
        {f("defaultTime", "Gewone tyd")}
        {f("defaultPlace", "Gewone plek")}
      </div>
      <label className="field">
        <span>Gewoonlik teenwoordig (een per reël)</span>
        <textarea rows={5} value={t.defaultPresent} onChange={(e) => onChange({ defaultPresent: e.target.value })} />
      </label>
      <div className="field">
        <span style={{ fontWeight: 600, fontSize: 14 }}>Vaste agendapunte (in volgorde)</span>
        {secs.map((s, i) => (
          <div key={i} className="edit-rows" style={{ marginTop: 6 }}>
            <div className="er" style={{ gridTemplateColumns: "1.2fr 0.7fr 1.6fr auto" }}>
              <input type="text" value={s.title} placeholder="Item" onChange={(e) => setSec(i, { title: e.target.value })} />
              <input type="text" value={s.actionBy} placeholder="Aksie deur" onChange={(e) => setSec(i, { actionBy: e.target.value })} />
              <input type="text" value={s.guidance} placeholder="Wat val hieronder?" onChange={(e) => setSec(i, { guidance: e.target.value })} />
              <div className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                <button className="btn small ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button className="btn small ghost" disabled={i === secs.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button className="btn small ghost danger" onClick={() => onChange({ sections: secs.filter((_, j) => j !== i) })}>✕</button>
              </div>
            </div>
          </div>
        ))}
        <button className="btn small" style={{ marginTop: 6 }} onClick={() => onChange({ sections: [...secs, { title: "", actionBy: "", guidance: "" }] })}>+ Item</button>
      </div>
      <label className="field">
        <span>Skryfstyl</span>
        <textarea rows={6} value={t.style} onChange={(e) => onChange({ style: e.target.value })} />
      </label>
    </div>
  );
}
