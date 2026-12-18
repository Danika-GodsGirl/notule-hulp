"use client";
import { useEffect, useRef, useState } from "react";
import { chat } from "@/lib/api";
import { deletePoster, listPosters, newId, savePoster } from "@/lib/db";
import { MONTHS, longDate, nextSunday, parseIso } from "@/lib/dates";
import { download } from "@/lib/export";
import type { Poster, PosterKind } from "@/lib/types";

const BGS: { src: string; name: string; dark: boolean }[] = [
  { src: "/agtergronde/oggend.jpg", name: "Sonop", dark: false },
  { src: "/agtergronde/hemel.jpg", name: "Hemel", dark: false },
  { src: "/agtergronde/perkament.jpg", name: "Perkament", dark: false },
  { src: "/agtergronde/natuur.jpg", name: "Natuur", dark: false },
  { src: "/agtergronde/nag-ster.jpg", name: "Ster", dark: true },
  { src: "/agtergronde/kersfees.jpg", name: "Kersfees", dark: true },
  { src: "/agtergronde/goud.jpg", name: "Goud", dark: true },
  { src: "/agtergronde/donkerblou.jpg", name: "Donkerblou", dark: true },
];

const KINDS: { id: PosterKind; label: string }[] = [
  { id: "erediens", label: "⛪ Erediens" },
  { id: "advertensie", label: "📢 Advertensie" },
  { id: "verjaarsdag", label: "🎂 Verjaarsdag" },
  { id: "skedule", label: "🗓 Skedule" },
];

function sundayText(s: string) {
  const d = parseIso(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const DEFAULTS: Record<PosterKind, () => Record<string, string>> = {
  erediens: () => ({
    invite: "Almal word uitgenooi om",
    date: sundayText(nextSunday()),
    time: "10h00",
    place: "Elflora se erediens",
    attend: "by te woon.",
    infoHead: "Die inligting vir Sondag se diens:",
    scripture: "",
    body: "",
    closing: "Kom saam en laat ons saam die Woord beleef!",
    notes: "",
  }),
  advertensie: () => ({
    title: "Elflora Gemeente",
    lead: "Ons vra asseblief vir",
    highlight: "nie-bederfbare blikkies kos",
    sub: "vir die koskas.",
    thanks: "Baie dankie vir julle ondersteuning!",
    verse: "“Gee, en dit sal vir julle gegee word …” (Lukas 6:38)",
    footer: "Saam help ons ons medemens",
    notes: "",
  }),
  verjaarsdag: () => ({
    name: "",
    title: "Baie geluk met u",
    big: "Verjaarsdag!",
    message: "Mag die Here u ryklik seën, u met vreugde vul, u krag gee en u lewenspad met Sy liefde verlig.",
    verse: "Numeri 6:24-26",
    from: "Met liefde van Elflora gemeente",
    notes: "",
  }),
  skedule: () => ({
    title: "BELANGRIKE KERKDIENSTE",
    subtitle: `${MONTHS[new Date().getMonth()].toUpperCase()} ${new Date().getFullYear()}`,
    intro: "Gemeente, neem asseblief kennis van die volgende reëlings:",
    rows: "6 DESEMBER | Geen erediens by Elflora nie. Horison • 09h00\n13 DESEMBER | Elflora • 10h00",
    footer: "Ons nooi almal hartlik uit om saam erediens by te woon.",
    notes: "",
  }),
};

// What the AI must return for each kind (always Afrikaans)
const AI_SPEC: Record<PosterKind, string> = {
  erediens: `{"scripture": "Bible reference, e.g. Nehemia 4", "body": "3-5 short lines (max 55 words) that explain the theme of the sermon warmly and invite people, in the style: 'Die verhaal van … leer ons …'", "closing": "short inviting closing line, max 9 words", "caption": "WhatsApp message (3-6 lines) with date, time, place and theme, warm and inviting, 1-3 fitting emoji", "image": "English description of a fitting background picture WITHOUT any text, e.g. 'ancient Jerusalem walls being rebuilt at sunrise, warm light'"}`,
  advertensie: `{"title": "...", "lead": "...", "highlight": "the key ask, max 6 words", "sub": "...", "thanks": "...", "verse": "a short fitting Bible verse in Afrikaans with reference", "footer": "...", "caption": "WhatsApp message (2-5 lines)", "image": "English description of a fitting background picture WITHOUT text"}`,
  verjaarsdag: `{"message": "a warm blessing of 2-3 short lines", "verse": "Bible reference that fits", "caption": "WhatsApp birthday message (2-4 lines)", "image": "English description of a fitting background picture WITHOUT text, e.g. 'proteas and a gift box at sunrise'"}`,
  skedule: `{"title": "...", "subtitle": "...", "intro": "...", "rows": "one line per service: 'DATE | details', e.g. '16 DESEMBER – GELOFTEDAG | Horison • 09h00'", "footer": "...", "caption": "WhatsApp message (3-6 lines)", "image": "English description of a fitting background picture WITHOUT text"}`,
};

const sh = (dark: boolean) => (dark ? "p-shadow-d" : "p-shadow");

function PosterView({ p, dark }: { p: Poster; dark: boolean }) {
  const f = p.fields;
  const ink = dark ? "#fff" : "#10213a";
  const bg = <div className="bgimg" style={{ backgroundImage: `url(${p.background})` }} />;
  if (p.kind === "erediens")
    return (
      <div className="poster" style={{ color: ink }}>
        {bg}
        <div className="p-inner" style={{ gap: 6 }}>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 66 }}>{f.invite}</div>
          <div className="p-band" style={{ fontSize: 82, fontWeight: 700, fontFamily: "Lora, serif", lineHeight: 1.05, marginTop: 6 }}>
            {f.date}
            <div style={{ fontSize: 58, color: "#f3c969" }}>om {f.time}</div>
          </div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 70, lineHeight: 1.05, marginTop: 12 }}>{f.place}</div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 50, marginTop: -4 }}>{f.attend}</div>
          <div className="p-paper" style={{ marginTop: 18, color: "#10213a", maxWidth: 900 }}>
            <div style={{ fontSize: 34, fontWeight: 700 }}>{f.infoHead}</div>
            {f.scripture && <div className="p-script" style={{ fontSize: 62, color: "#10213a", margin: "4px 0" }}>{f.scripture}</div>}
            <div style={{ fontSize: 30, lineHeight: 1.35, whiteSpace: "pre-line" }}>{f.body || "…"}</div>
          </div>
          <div className="p-band" style={{ marginTop: "auto", fontFamily: "Dancing Script, cursive", fontSize: 46, fontWeight: 700 }}>{f.closing}</div>
        </div>
      </div>
    );
  if (p.kind === "advertensie")
    return (
      <div className="poster" style={{ color: ink }}>
        {bg}
        <div className="p-inner" style={{ justifyContent: "center", gap: 14 }}>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 92 }}>{f.title}</div>
          <div className={sh(dark)} style={{ fontSize: 52, fontWeight: 700 }}>{f.lead}</div>
          <div className="p-band" style={{ fontSize: 64, fontWeight: 700, borderRadius: 40, padding: "12px 44px" }}>{f.highlight}</div>
          <div className={sh(dark)} style={{ fontSize: 52, fontWeight: 700 }}>{f.sub}</div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 58, marginTop: 14 }}>{f.thanks}</div>
          <div className="p-paper" style={{ marginTop: 24, fontSize: 30, fontStyle: "italic", color: "#10213a" }}>{f.verse}</div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 54, marginTop: 10 }}>{f.footer}</div>
        </div>
      </div>
    );
  if (p.kind === "verjaarsdag")
    return (
      <div className="poster" style={{ color: ink }}>
        {bg}
        <div className="p-inner" style={{ justifyContent: "center", gap: 6 }}>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 110 }}>{f.name || "Naam"}</div>
          <div className={sh(dark)} style={{ fontSize: 56, fontWeight: 700 }}>{f.title}</div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 130, lineHeight: 1 }}>{f.big}</div>
          <div className="p-paper" style={{ marginTop: 30, maxWidth: 820, color: "#10213a" }}>
            <div style={{ fontSize: 38, fontStyle: "italic", lineHeight: 1.35 }}>{f.message}</div>
            <div style={{ fontSize: 28, marginTop: 10 }}>{f.verse}</div>
          </div>
          <div className={`p-script ${sh(dark)}`} style={{ fontSize: 56, marginTop: 30 }}>♡ {f.from} ♡</div>
        </div>
      </div>
    );
  const rows = (f.rows || "").split("\n").filter((r) => r.trim()).map((r) => r.split("|").map((x) => x.trim()));
  return (
    <div className="poster" style={{ color: ink }}>
      {bg}
      <div className="p-inner" style={{ gap: 10 }}>
        <div className={sh(dark)} style={{ fontSize: 58, fontWeight: 700, letterSpacing: 2 }}>{f.title}</div>
        <div className={sh(dark)} style={{ fontSize: 76, fontWeight: 700, color: dark ? "#f3c969" : "#9a6d22" }}>{f.subtitle}</div>
        <div className="p-paper" style={{ width: "100%", color: "#10213a", padding: "20px 26px" }}>
          <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 12 }}>{f.intro}</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 28 }}>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ background: "#7a1f1f", color: "#fff", fontWeight: 700, padding: "12px 14px", border: "2px solid #fff", width: "42%" }}>{r[0]}</td>
                  <td style={{ background: "rgba(255,255,255,0.9)", padding: "12px 14px", border: "2px solid #e8dcc4", textAlign: "left", whiteSpace: "pre-line" }}>{(r[1] || "").replace(/\. /g, ".\n")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={sh(dark)} style={{ fontSize: 30, fontWeight: 600, marginTop: "auto", maxWidth: 900 }}>{f.footer}</div>
      </div>
    </div>
  );
}

export default function Studio({ id }: { id?: string }) {
  const [p, setP] = useState<Poster>(() => ({ id: newId(), kind: "erediens", createdAt: Date.now(), background: BGS[0].src, fields: DEFAULTS.erediens(), caption: "" }));
  const [dark, setDark] = useState(false);
  const [aiImage, setAiImage] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<Poster[]>([]);
  const [scale, setScale] = useState(0.5);
  const wrapRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listPosters().then((h) => {
      setHistory(h);
      const found = id && h.find((x) => x.id === id);
      if (found) {
        setP(found);
        setDark(BGS.find((b) => b.src === found.background)?.dark ?? false);
      }
    });
  }, [id]);
  useEffect(() => {
    const fit = () => setScale(Math.min(0.6, ((wrapRef.current?.clientWidth || 560) - 32) / 1080));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const set = (k: string, v: string) => setP((x) => ({ ...x, fields: { ...x.fields, [k]: v } }));
  const field = (k: string, label: string, area = false, ph = "") => (
    <label className="field" key={k}>
      <span>{label}</span>
      {area ? <textarea rows={4} value={p.fields[k] || ""} placeholder={ph} onChange={(e) => set(k, e.target.value)} /> : <input type="text" value={p.fields[k] || ""} placeholder={ph} onChange={(e) => set(k, e.target.value)} />}
    </label>
  );

  const setKind = (kind: PosterKind) => {
    setP({ id: newId(), kind, createdAt: Date.now(), background: kind === "verjaarsdag" ? BGS[0].src : kind === "skedule" ? BGS[2].src : BGS[0].src, fields: DEFAULTS[kind](), caption: "" });
    setDark(false);
  };

  const writeWithAI = async () => {
    setBusy("Skryf die teks…");
    setNote("");
    try {
      const f = p.fields;
      const context =
        p.kind === "erediens"
          ? `Service: ${f.place} on ${f.date} at ${f.time}. Scripture: ${f.scripture || "(choose from the notes)"}.\nWhat the minister wants to bring across: ${f.notes || "(none given)"}`
          : p.kind === "verjaarsdag"
            ? `Birthday of: ${f.name}. Notes: ${f.notes}`
            : `Notes from the church office: ${f.notes || "(none)"}\nCurrent text: ${JSON.stringify(f)}`;
      const raw = await chat(
        [
          {
            role: "system",
            content: `You write short, warm, reverent texts for the WhatsApp group of the NHKA congregation El-Flora (Nederduitsch Hervormde Kerk van Afrika).
Write ONLY in South African Afrikaans – never Dutch, never English (except the "image" field, which is English for the picture generator).
Use correct Afrikaans spelling with ë, ê, ’n. Reply with ONE JSON object only:
${AI_SPEC[p.kind]}`,
          },
          { role: "user", content: context },
        ],
        900,
        { json: true },
      );
      const s = raw.replace(/^```(?:json)?/i, "").replace(/```\s*$/, "");
      const d = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)) as Record<string, string>;
      const { caption, image, ...rest } = d;
      setP((x) => ({ ...x, fields: { ...x.fields, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v === "string" && v.trim())) }, caption: caption || x.caption }));
      if (image) setAiImage(image);
      setNote("✓ Teks geskryf. Lees dit deur en verander gerus. Druk “Maak AI-prent” vir ’n agtergrond wat by die tema pas.");
    } catch (e) {
      setNote((e as Error).message || "Kon nie die teks skryf nie.");
    } finally {
      setBusy("");
    }
  };

  const makeImage = async () => {
    const prompt = aiImage || (p.kind === "erediens" ? `Christian church theme: ${p.fields.scripture} ${p.fields.notes}` : `Christian church theme, ${p.fields.notes || p.kind}`);
    setBusy("Maak ’n prent… (tot ’n minuut)");
    setNote("");
    try {
      const r = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) });
      const d = await r.json();
      if (!r.ok || !d.image) throw new Error(d.error || "Kon nie ’n prent maak nie.");
      setP((x) => ({ ...x, background: d.image }));
      setDark(false);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const png = async () => {
    const { toPng } = await import("html-to-image");
    const node = exportRef.current?.querySelector(".poster") as HTMLElement;
    const url = await toPng(node, { pixelRatio: 1, cacheBust: true, width: 1080, height: 1080 });
    return new File([await (await fetch(url)).blob()], `Elflora ${p.kind} ${new Date().toISOString().slice(0, 10)}.png`, { type: "image/png" });
  };

  const keep = async () => {
    await savePoster({ ...p, createdAt: Date.now() });
    setHistory(await listPosters());
  };

  const share = async () => {
    setBusy("Maak die prent…");
    try {
      const file = await png();
      await keep();
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: p.caption }).catch(() => {});
      else {
        download(file, file.name);
        if (p.caption) await navigator.clipboard.writeText(p.caption).catch(() => {});
        setNote("Die prent is afgelaai en die boodskap gekopieer. Maak WhatsApp oop, kies die groep, plak die boodskap en heg die prent aan.");
      }
    } finally {
      setBusy("");
    }
  };

  const save = async () => {
    setBusy("Maak die prent…");
    try {
      const f = await png();
      download(f, f.name);
      await keep();
    } finally {
      setBusy("");
    }
  };

  const k = p.kind;
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">WhatsApp</div>
          <h1>Plakkate en temas</h1>
          <p>Vul die tema in, laat die app die Afrikaanse teks skryf, kies ’n agtergrond – en deel dit in die gemeentegroep.</p>
        </div>
      </div>

      <div className="studio">
        <div className="stack">
          <div className="kinds">
            {KINDS.map((x) => (
              <button key={x.id} className={k === x.id ? "on" : ""} onClick={() => setKind(x.id)}>{x.label}</button>
            ))}
          </div>

          <div className="card stack">
            <h3>1. Waaroor gaan dit?</h3>
            {k === "erediens" && (
              <>
                <div className="grid2">
                  {field("date", "Datum", false, "bv. 13 Desember")}
                  {field("time", "Tyd", false, "10h00")}
                </div>
                {field("place", "Diens", false, "bv. Elflora se erediens / Horison Geloftedagerediens")}
                {field("scripture", "Skriflesing", false, "bv. Galasiërs 4: 4-7")}
              </>
            )}
            {k === "verjaarsdag" && field("name", "Vir wie?", false, "bv. Ds Gerhard")}
            {field("notes", k === "erediens" ? "Wat wil die leraar oordra? (sy notas of tema)" : "Wat moet dit sê? (kort notas)", true,
              k === "erediens" ? "bv. Nehemia herbou die mure; ons moet ook soms herbou en herstel…" : k === "skedule" ? "bv. 6 Des geen diens by Elflora, Horison 09h00; 16 Des Geloftedag…" : "")}
            <button className="btn gold" onClick={writeWithAI} disabled={!!busy}>✨ Skryf die teks vir my</button>
          </div>

          <div className="card stack">
            <h3>2. Teks op die plakkaat</h3>
            {k === "erediens" && (
              <>
                {field("invite", "Boaan")}
                {field("attend", "Ná die diens")}
                {field("infoHead", "Opskrif van die blokkie")}
                {field("body", "Tema-teks", true)}
                {field("closing", "Slotreël")}
              </>
            )}
            {k === "advertensie" && (
              <>
                {field("title", "Opskrif")}
                {field("lead", "Reël 1")}
                {field("highlight", "Uitgelig")}
                {field("sub", "Reël 2")}
                {field("thanks", "Dankie-reël")}
                {field("verse", "Teksvers")}
                {field("footer", "Onderaan")}
              </>
            )}
            {k === "verjaarsdag" && (
              <>
                {field("title", "Reël 1")}
                {field("big", "Groot woord")}
                {field("message", "Seënwens", true)}
                {field("verse", "Teksverwysing")}
                {field("from", "Van")}
              </>
            )}
            {k === "skedule" && (
              <>
                {field("title", "Opskrif")}
                {field("subtitle", "Maand")}
                {field("intro", "Inleiding")}
                {field("rows", "Dienste (een per reël: DATUM | besonderhede)", true)}
                {field("footer", "Onderaan", true)}
              </>
            )}
          </div>

          <div className="card stack">
            <h3>3. Agtergrond</h3>
            <div className="bgpick">
              {BGS.map((b) => (
                <button
                  key={b.src}
                  title={b.name}
                  className={p.background === b.src ? "on" : ""}
                  style={{ backgroundImage: `url(${b.src})` }}
                  onClick={() => {
                    setP((x) => ({ ...x, background: b.src }));
                    setDark(b.dark);
                  }}
                />
              ))}
            </div>
            <div className="row">
              <button className="btn" onClick={makeImage} disabled={!!busy}>🎨 Maak AI-prent</button>
              <label className="btn">
                🖼 Eie foto
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setP((x) => ({ ...x, background: String(r.result) }));
                    r.readAsDataURL(f);
                  }}
                />
              </label>
              <label className="small row" style={{ gap: 6 }}>
                <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> wit letters
              </label>
            </div>
            {aiImage && <p className="muted small">Prent-idee: {aiImage}</p>}
          </div>

          <div className="card stack">
            <h3>4. WhatsApp-boodskap</h3>
            <textarea rows={6} value={p.caption} placeholder="Die boodskap wat saam met die prent gestuur word." onChange={(e) => setP((x) => ({ ...x, caption: e.target.value }))} />
            <div className="row">
              <button className="btn gold big" onClick={share} disabled={!!busy}>💬 Deel op WhatsApp</button>
              <button className="btn" onClick={save} disabled={!!busy}>⬇ Laai prent af</button>
              <button className="btn ghost" onClick={() => navigator.clipboard.writeText(p.caption)}>📋 Kopieer boodskap</button>
            </div>
          </div>
        </div>

        <div className="poster-wrap" ref={wrapRef}>
          {(busy || note) && <p className={`notice small ${busy ? "blue" : ""}`}>{busy || note}</p>}
          <div style={{ width: 1080 * scale, height: 1080 * scale, overflow: "hidden", margin: "0 auto", borderRadius: 8 }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>
              <PosterView p={p} dark={dark} />
            </div>
          </div>
          {history.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <b className="small">Vorige plakkate</b>
              <ul className="mini-list">
                {history.slice(0, 8).map((h) => (
                  <li key={h.id}>
                    <a href={`#/whatsapp/${h.id}`}>{KINDS.find((x) => x.id === h.kind)?.label} · {h.fields.date || h.fields.name || h.fields.highlight || h.fields.subtitle || longDate(new Date(h.createdAt).toISOString().slice(0, 10))}</a>
                    <button className="btn small ghost danger" onClick={async () => { await deletePoster(h.id); setHistory(await listPosters()); }}>✕</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="kb-offscreen" ref={exportRef}>
        <PosterView p={p} dark={dark} />
      </div>
    </div>
  );
}
