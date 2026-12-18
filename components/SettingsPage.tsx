"use client";
import { useEffect, useRef, useState } from "react";
import { exportBackup, getSettings, getTemplates, importBackup, newId, saveSettings, saveTemplates } from "@/lib/db";
import { download } from "@/lib/export";
import { DEFAULT_TEMPLATES } from "@/lib/templates";
import type { Settings, Template } from "@/lib/types";

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const tplRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSettings().then(setS);
    getTemplates().then(setTemplates);
  }, []);

  const updateS = (patch: Partial<Settings>) => {
    const next = { ...s!, ...patch };
    setS(next);
    saveSettings(next);
  };
  const updateT = (next: Template[]) => {
    setTemplates(next);
    saveTemplates(next);
  };
  const patchT = (id: string, patch: Partial<Template>) => updateT(templates.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  if (!s) return <p className="muted">Laai…</p>;

  return (
    <div className="stack">
      <h1 className="serif" style={{ margin: 0 }}>Instellings</h1>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>Gemeente</h3>
        <div className="grid2">
          <label className="field">
            <span>Naam van die gemeente</span>
            <input type="text" value={s.congregation} onChange={(e) => updateS({ congregation: e.target.value })} placeholder="bv. Pretoria-Oos" />
          </label>
          <label className="field">
            <span>Skriba (jou naam)</span>
            <input type="text" value={s.secretary} onChange={(e) => updateS({ secretary: e.target.value })} />
          </label>
        </div>
        <label className="field">
          <span>Woordelys: name en woorde wat reg gespel moet word</span>
          <textarea
            rows={4}
            value={s.vocabulary}
            onChange={(e) => updateS({ vocabulary: e.target.value })}
            placeholder="bv. Ds. Van der Merwe, ouderling Pretorius, diaken Botha, kerkraad, konsistorie, kategese, Nagmaal, ringsvergadering"
          />
          <small>Die transkripsie gebruik hierdie lys om name van lede en kerkwoorde beter te herken. Hou dit kort (die belangrikste ±50 woorde).</small>
        </label>
      </div>

      <div className="card stack">
        <div className="row spread">
          <h3 style={{ margin: 0 }}>Notule-sjablone</h3>
          <div className="row">
            <button
              className="btn small"
              onClick={() => {
                const t: Template = { ...DEFAULT_TEMPLATES[2], id: newId(), name: "Nuwe sjabloon" };
                updateT([...templates, t]);
                setOpen(t.id);
              }}
            >
              + Nuwe sjabloon
            </button>
            <button className="btn small" onClick={() => download(new Blob([JSON.stringify(templates, null, 2)], { type: "application/json" }), "Notule-sjablone.json")}>
              ⬇ Stoor sjablone
            </button>
            <button className="btn small" onClick={() => tplRef.current?.click()}>⬆ Laai sjablone</button>
            <input
              ref={tplRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const data = JSON.parse(await f.text()) as Template[];
                  if (!Array.isArray(data) || !data.every((t) => t.id && t.name && Array.isArray(t.sections))) throw new Error();
                  updateT(data);
                  setNote(`${data.length} sjablone gelaai.`);
                } catch {
                  setNote("Daardie lêer bevat nie geldige sjablone nie.");
                }
                e.target.value = "";
              }}
            />
          </div>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Die sjablone hier is voorlopig. Vervang die afdelings met dié van die amptelike NHKA-notules sodat die notule presies dieselfde uitleg kry.
        </p>
        {note && <p className="small">{note}</p>}

        {templates.map((t) => (
          <div key={t.id} className="card" style={{ boxShadow: "none", padding: 16 }}>
            <div className="row spread">
              <strong>{t.name}</strong>
              <div className="row">
                <button className="btn small" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Maak toe" : "Wysig"}</button>
                {templates.length > 1 && (
                  <button className="btn small danger" onClick={() => confirm(`Skrap "${t.name}"?`) && updateT(templates.filter((x) => x.id !== t.id))}>
                    Skrap
                  </button>
                )}
              </div>
            </div>
            {open === t.id && <TemplateEditor t={t} onChange={(p) => patchT(t.id, p)} />}
          </div>
        ))}
        <div>
          <button className="btn small ghost" onClick={() => confirm("Herstel die oorspronklike voorlopige sjablone? Jou eie sjablone sal verdwyn.") && updateT(DEFAULT_TEMPLATES)}>
            Herstel oorspronklike sjablone
          </button>
        </div>
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>Rugsteun</h3>
        <p className="muted small" style={{ margin: 0 }}>
          Alles word net in hierdie blaaier op hierdie rekenaar gestoor. Stoor gereeld 'n rugsteun (bv. na OneDrive of 'n geheuestokkie), of gebruik dit om
          alles na 'n ander rekenaar te skuif. Die klank self is nie in die rugsteun nie.
        </p>
        <div className="row">
          <button
            className="btn"
            onClick={async () => {
              const data = await exportBackup();
              download(new Blob([JSON.stringify(data)], { type: "application/json" }), `Notule-Hulp rugsteun ${new Date().toISOString().slice(0, 10)}.json`);
            }}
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
                const n = await importBackup(JSON.parse(await f.text()));
                alert(`Herstel: ${n} vergaderings.`);
                location.reload();
              } catch (err) {
                alert((err as Error).message || "Kon nie herstel nie.");
              }
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="card row spread">
        <span className="muted small">Klaar vir vandag?</span>
        <button className="btn small" onClick={async () => { await fetch("/api/logout", { method: "POST" }); location.reload(); }}>Meld af</button>
      </div>
    </div>
  );
}

function TemplateEditor({ t, onChange }: { t: Template; onChange: (p: Partial<Template>) => void }) {
  const secs = t.sections;
  const setSec = (i: number, p: Partial<Template["sections"][number]>) => onChange({ sections: secs.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const move = (i: number, d: number) => {
    const next = [...secs];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange({ sections: next });
  };
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <label className="field">
        <span>Naam</span>
        <input type="text" value={t.name} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <label className="field">
        <span>Opskrif bo-aan die notule</span>
        <textarea rows={3} value={t.heading} onChange={(e) => onChange({ heading: e.target.value })} />
        <small>Gebruik {"{gemeente}"}, {"{vergadering}"}, {"{datum}"}, {"{tyd}"} en {"{plek}"} – dit word outomaties ingevul. Die laaste reël word die titel.</small>
      </label>
      <div className="field sections-editor">
        <span style={{ fontWeight: 600, fontSize: 15 }}>Afdelings (in volgorde)</span>
        {secs.map((s, i) => (
          <div className="sec" key={i}>
            <input type="text" value={s.title} onChange={(e) => setSec(i, { title: e.target.value })} placeholder={`${i + 1}. Opskrif`} />
            <input type="text" value={s.guidance} onChange={(e) => setSec(i, { guidance: e.target.value })} placeholder="Wat moet hier staan?" />
            <div className="row" style={{ gap: 4 }}>
              <button className="btn small" disabled={i === 0} onClick={() => move(i, -1)} title="Skuif op">↑</button>
              <button className="btn small" disabled={i === secs.length - 1} onClick={() => move(i, 1)} title="Skuif af">↓</button>
              <button className="btn small danger" onClick={() => onChange({ sections: secs.filter((_, j) => j !== i) })} title="Verwyder">✕</button>
            </div>
          </div>
        ))}
        <button className="btn small" onClick={() => onChange({ sections: [...secs, { title: "", guidance: "" }] })}>+ Afdeling</button>
      </div>
      <label className="field">
        <span>Skryfreëls vir die notule</span>
        <textarea rows={6} value={t.style} onChange={(e) => onChange({ style: e.target.value })} />
        <small>Bv. tydsvorm, hoe besluite geskryf word, of name met titels (Ouderling/Diaken) geskryf word.</small>
      </label>
      <label className="field">
        <span>Ondertekening onderaan</span>
        <textarea rows={3} value={t.signature} onChange={(e) => onChange({ signature: e.target.value })} />
      </label>
    </div>
  );
}
