"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  addAdvert,
  deleteKerkblad,
  getAdverts,
  getChurch,
  getCouples,
  getKerkblad,
  getMembers,
  listKerkblaaie,
  newId,
  removeAdvert,
  saveDatesList,
  saveKerkblad,
  savePrayerList,
} from "@/lib/db";
import { coverDate, iso, longDate, parseIso } from "@/lib/dates";
import { applyYouTube, createKerkblad, DEFAULT_LITURGY, fetchYouTube, liturgyTitle, statsPeriod, youTubeError } from "@/lib/kerkblad";
import { anniversariesForWeek, birthdaysForWeek } from "@/lib/members";
import { download } from "@/lib/export";
import type { Advert, Church, DateLine, Kerkblad, LiturgyLine, PersonLine, Stats } from "@/lib/types";
import KerkbladPages from "./KerkbladPages";

const readFile = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(f);
  });

// Shrink big photos before storing them
async function shrink(dataUrl: string, max = 1600) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.86);
}

function move<T>(arr: T[], i: number, d: number) {
  const a = [...arr];
  const [x] = a.splice(i, 1);
  a.splice(Math.max(0, Math.min(a.length, i + d)), 0, x);
  return a;
}

export default function KerkbladEditor({ id }: { id: string }) {
  const [k, setK] = useState<Kerkblad | null | undefined>(undefined);
  const [church, setChurch] = useState<Church | null>(null);
  const [ads, setAds] = useState<Advert[]>([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(true);
  const [scale, setScale] = useState(0.62);
  const previewRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    (async () => {
      setChurch(await getChurch());
      setAds(await getAdverts());
      if (id.startsWith("nuut-")) {
        const date = id.slice(5);
        const existing = (await listKerkblaaie()).find((x) => x.date === date);
        if (existing) {
          window.location.replace(`#/kerkblad/${existing.id}`);
          return;
        }
        setBusy("Maak die kerkblad… (haal ook die YouTube-syfers)");
        const fresh = await createKerkblad(date);
        await saveKerkblad(fresh);
        setBusy("");
        window.location.replace(`#/kerkblad/${fresh.id}`);
        return;
      }
      setK((await getKerkblad(id)) ?? null);
    })();
  }, [id]);

  useEffect(() => {
    const fit = () => {
      const w = previewRef.current?.clientWidth || 600;
      setScale(Math.min(0.9, (w - 32) / 794));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [k?.id]);

  const update = useCallback((patch: Partial<Kerkblad>) => {
    setK((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...patch };
      setSaved(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        await saveKerkblad(next);
        // Prayer requests and dates carry over to the next kerkblad
        if (patch.prayer) await savePrayerList(next.prayer);
        if (patch.dates) await saveDatesList(next.dates);
        setSaved(true);
      }, 600);
      return next;
    });
  }, []);

  if (busy) return <div className="card empty"><p>{busy}</p></div>;
  if (k === undefined || !church) return <p className="muted">Laai…</p>;
  if (k === null)
    return (
      <div className="card empty">
        <p>Hierdie kerkblad bestaan nie op hierdie rekenaar nie.</p>
        <a className="btn" href="#/kerkblad">Terug</a>
      </div>
    );

  const pages = () => Array.from(printRef.current?.querySelectorAll<HTMLElement>(".kb-page") || []);

  const toPngs = async () => {
    const { toPng } = await import("html-to-image");
    const out: { name: string; url: string }[] = [];
    for (const [i, el] of pages().entries()) {
      setNote(`Maak prent ${i + 1} van 4…`);
      const url = await toPng(el, { pixelRatio: 2, cacheBust: true, skipAutoScale: true });
      out.push({ name: `Kerkblad ${k.date} bladsy ${i + 1}.png`, url });
    }
    setNote("");
    return out;
  };

  const savePngs = async () => {
    for (const p of await toPngs()) download(await (await fetch(p.url)).blob(), p.name);
  };

  const sharePngs = async () => {
    const imgs = await toPngs();
    const files = await Promise.all(imgs.map(async (p) => new File([await (await fetch(p.url)).blob()], p.name, { type: "image/png" })));
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files })) {
      await navigator.share({ files, title: `Kerkblad ${longDate(k.date)}` }).catch(() => {});
    } else {
      for (const f of files) download(f, f.name);
      setNote("Die 4 prente is afgelaai. Stuur dit in WhatsApp (klik die 📎 en kies die prente).");
    }
  };

  const setLit = (i: number, p: Partial<LiturgyLine>) => update({ liturgy: k.liturgy.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const setRow = (key: "prayer" | "birthdays" | "anniversaries", i: number, p: Partial<PersonLine>) =>
    update({ [key]: k[key].map((r, j) => (j === i ? { ...r, ...p } : r)) } as Partial<Kerkblad>);
  const setDate = (i: number, p: Partial<DateLine>) => update({ dates: k.dates.map((r, j) => (j === i ? { ...r, ...p } : r)) });
  const setStat = (which: "statsPrev" | "statsCur", key: keyof Stats, v: string) => update({ [which]: { ...k[which], [key]: v } } as Partial<Kerkblad>);

  const refreshPeople = async (until?: string) => {
    const [members, couples] = await Promise.all([getMembers(), getCouples()]);
    if (!members.length && !couples.length) {
      setNote("Die lidmaatlys is nog leeg – laai dit eers onder Lidmate.");
      return;
    }
    // Several weeks at once (e.g. over Kersfees): take every week up to the chosen date
    let b = birthdaysForWeek(members, k.date), a = anniversariesForWeek(couples, k.date);
    if (until && until > k.date) {
      const d = parseIso(k.date);
      for (d.setDate(d.getDate() + 7); iso(d) <= until; d.setDate(d.getDate() + 7)) {
        b = [...b, ...birthdaysForWeek(members, iso(d))];
        a = [...a, ...anniversariesForWeek(couples, iso(d))];
      }
    }
    update({ birthdays: b, anniversaries: a });
    setNote(`✓ ${b.length} verjaarsdae en ${a.length} herdenkings uit die lidmaatlys.`);
  };

  const refreshYouTube = async () => {
    setNote("Haal syfers van YouTube…");
    const yt = await fetchYouTube(church.youtube, church.statsSince);
    if ("error" in yt) {
      setNote(youTubeError(yt.error));
      return;
    }
    update({ statsCur: applyYouTube(k.statsCur, yt) });
    setNote(
      yt.linked
        ? `✓ YouTube: ${yt.views} kyke, ${yt.shares} shares, ${yt.subscribers} intekenaars.`
        : `✓ YouTube: ${yt.views} kyke en ${yt.subscribers} intekenaars. (Koppel die kanaal onder Instellings vir die shares.)`,
    );
  };

  const readScreenshots = async (files: FileList | null) => {
    if (!files?.length) return;
    setNote("Lees die YouTube-skermskoot…");
    try {
      const images = await Promise.all(Array.from(files).slice(0, 4).map(async (f) => shrink(await readFile(f), 1600)));
      const r = await fetch("/api/vision", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images }) });
      const d = (await r.json()) as { views?: number | null; shares?: number | null; subscribers?: number | null; error?: string };
      if (d.error) throw new Error(d.error);
      const cur = { ...k.statsCur };
      const got: string[] = [];
      if (d.views != null) { cur.totalViews = String(d.views); got.push(`${d.views} kyke`); }
      if (d.shares != null) { cur.shares = String(d.shares); got.push(`${d.shares} shares`); }
      if (d.subscribers != null) { cur.subscribers = String(d.subscribers); got.push(`${d.subscribers} intekenaars`); }
      if (!got.length) throw new Error("Geen syfers op die skermskoot gevind nie. Probeer ’n skermskoot van YouTube Studio se Analytics-bladsy.");
      update({ statsCur: cur });
      setNote(`✓ Van die skermskoot gelees: ${got.join(", ")}. Kyk gou of dit reg is.`);
    } catch (e) {
      setNote((e as Error).message || "Kon nie die skermskoot lees nie.");
    }
  };

  const P = (key: "prayer" | "birthdays" | "anniversaries", withDate: boolean, placeholder: string) => (
    <div className="edit-rows">
      {k[key].map((r, i) => (
        <div key={r.id} className={`er ${withDate ? "three" : ""}`}>
          <input type="text" value={r.name} placeholder={placeholder} onChange={(e) => setRow(key, i, { name: e.target.value })} />
          {withDate && <input type="text" value={r.date || ""} placeholder="13 Des" onChange={(e) => setRow(key, i, { date: e.target.value })} />}
          <input type="tel" value={r.phone} placeholder="Selfoon" onChange={(e) => setRow(key, i, { phone: e.target.value })} />
          <button className="btn small ghost danger" onClick={() => update({ [key]: k[key].filter((_, j) => j !== i) } as Partial<Kerkblad>)}>✕</button>
        </div>
      ))}
      <button className="btn small" onClick={() => update({ [key]: [...k[key], { id: newId(), name: "", date: "", phone: "" }] } as Partial<Kerkblad>)}>+ Voeg by</button>
    </div>
  );

  const statKeys: [keyof Stats, string][] = [
    ["totalViews", "Totale kyke"],
    ["shares", "Shares"],
    ["subscribers", "Intekenaars"],
  ];

  return (
    <div className="stack">
      <div className="page-head no-print">
        <div>
          <a href="#/kerkblad" className="small">← Kerkblaaie</a>
          <h1>Kerkblad · {coverDate(k.date)}</h1>
          <p>{saved ? "✓ Gestoor" : "Stoor…"} · Alles wat jy links verander, sien jy dadelik regs.</p>
        </div>
        <div className="row">
          <button className="btn primary" onClick={() => window.print()}>🖨 Druk / stoor as PDF</button>
          <button className="btn gold" onClick={sharePngs}>💬 Deel op WhatsApp</button>
          <button className="btn" onClick={savePngs}>⬇ Prente</button>
        </div>
      </div>
      {note && <p className="notice small no-print">{note}</p>}

      <div className="kb-layout no-print">
        <div className="stack">
          <details className="sec" open>
            <summary>📅 Datum en voorblad</summary>
            <div className="stack">
              <label className="field">
                <span>Sondag</span>
                <input
                  type="date"
                  value={k.date}
                  onChange={(e) => e.target.value && update({ date: e.target.value, liturgyTitle: liturgyTitle(e.target.value), statsPeriod: statsPeriod(church.statsPeriodStart, e.target.value) })}
                />
              </label>
              <div className="row">
                <label className="btn small">
                  🖼 Kies ander voorbladfoto
                  <input type="file" accept="image/*" hidden onChange={async (e) => e.target.files?.[0] && update({ coverImage: await shrink(await readFile(e.target.files[0])) })} />
                </label>
                {k.coverImage !== "/kerkblad/voorblad.jpg" && (
                  <button className="btn small ghost" onClick={() => update({ coverImage: "/kerkblad/voorblad.jpg" })}>Gebruik weer die kerkfoto</button>
                )}
              </div>
              <p className="muted small">Kontakbesonderhede op die voorblad verander jy onder Instellings → Gemeente.</p>
            </div>
          </details>

          <details className="sec" open>
            <summary>📖 Liturgie</summary>
            <div className="stack">
              <label className="field">
                <span>Opskrif</span>
                <textarea rows={2} value={k.liturgyTitle} onChange={(e) => update({ liturgyTitle: e.target.value })} />
              </label>
              <div className="edit-rows">
                {k.liturgy.map((l, i) => (
                  <div key={l.id} style={{ marginBottom: 8 }}>
                    <div className="er" style={{ gridTemplateColumns: "0.9fr 1.3fr auto" }}>
                      <input type="text" value={l.label} onChange={(e) => setLit(i, { label: e.target.value })} />
                      {l.long ? (
                        <textarea rows={2} value={l.value} placeholder="Teks" onChange={(e) => setLit(i, { value: e.target.value })} />
                      ) : (
                        <input type="text" value={l.value} placeholder="bv. Lied 362: 1-2" onChange={(e) => setLit(i, { value: e.target.value })} />
                      )}
                      <div className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                        <button className="btn small ghost" title="Op" onClick={() => update({ liturgy: move(k.liturgy, i, -1) })}>↑</button>
                        <button className="btn small ghost" title="Af" onClick={() => update({ liturgy: move(k.liturgy, i, 1) })}>↓</button>
                        <button className="btn small ghost danger" title="Verwyder" onClick={() => update({ liturgy: k.liturgy.filter((_, j) => j !== i) })}>✕</button>
                      </div>
                    </div>
                    <label className="small muted" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <input type="checkbox" checked={!!l.long} onChange={(e) => setLit(i, { long: e.target.checked })} /> lang teks op ’n eie reël
                    </label>
                  </div>
                ))}
                <div className="row">
                  <button className="btn small" onClick={() => update({ liturgy: [...k.liturgy, { id: newId(), label: "", value: "" }] })}>+ Reël</button>
                  <button className="btn small ghost" onClick={() => confirm("Begin weer met die standaard-liturgie?") && update({ liturgy: DEFAULT_LITURGY() })}>Standaard-liturgie</button>
                </div>
              </div>
            </div>
          </details>

          <details className="sec">
            <summary>🙏 Gebedsversoeke ({k.prayer.length})</summary>
            <div>
              <p className="muted small">Hierdie lys gaan outomaties oor na volgende week se kerkblad.</p>
              {P("prayer", false, "Naam")}
            </div>
          </details>

          <details className="sec">
            <summary>🎂 Verjaarsdae ({k.birthdays.length}) en 💍 herdenkings ({k.anniversaries.length})</summary>
            <div className="stack">
              <div className="row">
                <button className="btn small primary" onClick={() => refreshPeople()}>↻ Haal uit lidmaatlys (hierdie week)</button>
                <label className="small row" style={{ gap: 6 }}>
                  tot en met
                  <input type="date" style={{ width: 160, padding: "5px 8px" }} onChange={(e) => e.target.value && refreshPeople(e.target.value)} />
                </label>
              </div>
              <p className="muted small">Sondag {longDate(k.date)} tot die Saterdag daarna. Kies “tot en met” as die volgende kerkblad later kom (bv. oor Kersfees).</p>
              <b className="small">Verjaarsdae</b>
              {P("birthdays", true, "Naam en van")}
              <b className="small">Huweliksherdenkings</b>
              {P("anniversaries", true, "bv. Danie en Ann Viljoen")}
            </div>
          </details>

          <details className="sec">
            <summary>📺 Aanlynerediens-statistieke</summary>
            <div className="stack">
              <div className="row">
                <label className="btn small primary">
                  📷 Lees YouTube-skermskoot
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => { readScreenshots(e.target.files); e.target.value = ""; }} />
                </label>
                <button className="btn small ghost" onClick={refreshYouTube}>↻ Haal van YouTube (as gekoppel)</button>
              </div>
              <p className="muted small" style={{ margin: 0 }}>
                Kies die skermskoot(e) van YouTube Studio met die kyke, shares en intekenaars – die app lees die syfers en sit dit onder “Huidige”.
              </p>
              <table className="mtable">
                <thead>
                  <tr>
                    <th />
                    <th>Vorige</th>
                    <th>Huidige</th>
                  </tr>
                </thead>
                <tbody>
                  {statKeys.map(([key, label]) => (
                    <tr key={key}>
                      <td className="small">{label}</td>
                      <td><input type="text" value={k.statsPrev[key]} onChange={(e) => setStat("statsPrev", key, e.target.value)} /></td>
                      <td><input type="text" value={k.statsCur[key]} onChange={(e) => setStat("statsCur", key, e.target.value)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <label className="field">
                <span>Tydperk</span>
                <input type="text" value={k.statsPeriod} onChange={(e) => update({ statsPeriod: e.target.value })} />
              </label>
              <p className="muted small">“Vorige” kom outomaties van verlede week se kerkblad.</p>
            </div>
          </details>

          <details className="sec">
            <summary>🗓 Volgende datums om te onthou ({k.dates.length})</summary>
            <div className="edit-rows">
              {k.dates.map((d, i) => (
                <div key={d.id} style={{ marginBottom: 8 }}>
                  <div className="er three">
                    <input type="text" value={d.what} placeholder="Wat" onChange={(e) => setDate(i, { what: e.target.value })} />
                    <input type="text" value={d.when} placeholder="Wanneer" onChange={(e) => setDate(i, { when: e.target.value })} />
                    <input type="text" value={d.time} placeholder="Tyd" onChange={(e) => setDate(i, { time: e.target.value })} />
                    <button className="btn small ghost danger" onClick={() => update({ dates: k.dates.filter((_, j) => j !== i) })}>✕</button>
                  </div>
                  <label className="small muted row" style={{ gap: 6 }}>
                    verwyder outomaties ná
                    <input type="date" value={d.until || ""} style={{ width: 160, padding: "4px 8px" }} onChange={(e) => setDate(i, { until: e.target.value })} />
                  </label>
                </div>
              ))}
              <button className="btn small" onClick={() => update({ dates: [...k.dates, { id: newId(), what: "", when: "", time: "" }] })}>+ Datum</button>
            </div>
          </details>

          <details className="sec">
            <summary>✉️ Boodskap onderaan bladsy 3 (opsioneel)</summary>
            <div>
              <textarea rows={5} value={k.page3Extra} placeholder="bv. Liewe Elflora Gemeente, mag julle elkeen ’n wonderlike Kersfees beleef…" onChange={(e) => update({ page3Extra: e.target.value })} />
            </div>
          </details>

          <details className="sec">
            <summary>📢 Advertensies ({k.adIds.length} gekies)</summary>
            <div className="stack">
              <div className="adpick">
                {ads.map((a) => {
                  const on = k.adIds.includes(a.id);
                  return (
                    <label key={a.id} className={on ? "on" : ""}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => update({ adIds: on ? k.adIds.filter((x) => x !== a.id) : [...k.adIds, a.id].slice(0, 6) })}
                      />
                      <img src={a.src} alt={a.name} />
                      <span>{a.name}</span>
                    </label>
                  );
                })}
              </div>
              <div className="row">
                <label className="btn small primary">
                  + Laai nuwe advertensie
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const name = prompt("Naam van die advertensie?", f.name.replace(/\.[^.]+$/, "")) || f.name;
                      const ad = { id: newId(), name, src: await shrink(await readFile(f), 1400) };
                      await addAdvert(ad);
                      setAds(await getAdverts());
                      update({ adIds: [...k.adIds, ad.id].slice(0, 6) });
                    }}
                  />
                </label>
                <select
                  className="btn small"
                  style={{ width: "auto" }}
                  value=""
                  onChange={async (e) => {
                    const ad = ads.find((a) => a.id === e.target.value);
                    if (ad && confirm(`Verwyder “${ad.name}” uit die biblioteek?`)) {
                      await removeAdvert(ad.id);
                      setAds(await getAdverts());
                      update({ adIds: k.adIds.filter((x) => x !== ad.id) });
                    }
                  }}
                >
                  <option value="">Verwyder een…</option>
                  {ads.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <p className="muted small">Kies tot 6. Hulle word op bladsy 4 bo die bankbesonderhede geplaas.</p>
            </div>
          </details>

          <div className="row">
            <button
              className="btn small ghost danger"
              onClick={async () => {
                if (!confirm("Skrap hierdie kerkblad?")) return;
                await deleteKerkblad(k.id);
                window.location.hash = "/kerkblad";
              }}
            >
              Skrap kerkblad
            </button>
          </div>
        </div>

        <div className="kb-preview" ref={previewRef}>
          <div style={{ width: 794 * scale, margin: "0 auto" }}>
            <div className="kb-scale" style={{ transform: `scale(${scale})`, width: 794, height: (1123 + 16) * 4 * scale }}>
              <KerkbladPages k={k} c={church} ads={ads} />
            </div>
          </div>
        </div>
      </div>

      {mounted &&
        createPortal(
          <div className="kb-offscreen" ref={printRef}>
            <KerkbladPages k={k} c={church} ads={ads} />
          </div>,
          document.body,
        )}
    </div>
  );
}
