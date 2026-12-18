"use client";
import { useEffect, useState } from "react";
import { askPersistentStorage } from "@/lib/db";
import Dashboard from "./Dashboard";
import Home from "./Home";
import NewMeeting from "./NewMeeting";
import MeetingView from "./MeetingView";
import SettingsPage from "./SettingsPage";
import Help from "./Help";
import Members from "./Members";
import KerkbladList from "./KerkbladList";
import KerkbladEditor from "./KerkbladEditor";
import Studio from "./Studio";

type Route =
  | { name: "home" }
  | { name: "meetings" }
  | { name: "new" }
  | { name: "meeting"; id: string }
  | { name: "kerkblaaie" }
  | { name: "kerkblad"; id: string }
  | { name: "studio"; id?: string }
  | { name: "members" }
  | { name: "settings" }
  | { name: "help" };

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, "").split("?")[0];
  if (h === "vergaderings") return { name: "meetings" };
  if (h === "nuut") return { name: "new" };
  if (h.startsWith("v/")) return { name: "meeting", id: h.slice(2) };
  if (h === "kerkblad") return { name: "kerkblaaie" };
  if (h.startsWith("kerkblad/")) return { name: "kerkblad", id: h.slice(9) };
  if (h === "whatsapp") return { name: "studio" };
  if (h.startsWith("whatsapp/")) return { name: "studio", id: h.slice(9) };
  if (h === "lidmate") return { name: "members" };
  if (h === "instellings") return { name: "settings" };
  if (h === "hulp") return { name: "help" };
  return { name: "home" };
}

const NAV: { href: string; label: string; ic: string; match: Route["name"][]; mobileHide?: boolean }[] = [
  { href: "#/", label: "Tuis", ic: "🏠", match: ["home"] },
  { href: "#/vergaderings", label: "Notules", ic: "📝", match: ["meetings", "new", "meeting"] },
  { href: "#/kerkblad", label: "Kerkblad", ic: "📰", match: ["kerkblaaie", "kerkblad"] },
  { href: "#/whatsapp", label: "WhatsApp", ic: "💬", match: ["studio"] },
  { href: "#/lidmate", label: "Lidmate", ic: "🎂", match: ["members"] },
  { href: "#/instellings", label: "Instellings", ic: "⚙️", match: ["settings"], mobileHide: true },
  { href: "#/hulp", label: "Hulp", ic: "❔", match: ["help"], mobileHide: true },
];

export default function App() {
  const [session, setSession] = useState<{ authed: boolean; configured: boolean } | null>(null);
  const [route, setRoute] = useState<Route>({ name: "home" });

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => setSession({ authed: true, configured: true }));
    const onHash = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    askPersistentStorage();
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (!session) return <div className="shell muted">Laai…</div>;
  if (!session.authed) return <Login onDone={() => setSession({ ...session, authed: true })} />;

  return (
    <div className="app">
      <aside className="side no-print">
        <a className="brand" href="#/">
          <span className="brand-mark">E</span>
          <span className="brand-text">
            <b>Notule-Hulp</b>
            <span>El-Flora kerkkantoor</span>
          </span>
        </a>
        <nav className="nav">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={`${n.match.includes(route.name) ? "on" : ""} ${n.mobileHide ? "hide-m" : ""}`}>
              <span className="ic">{n.ic}</span>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="foot">Alles bly veilig op hierdie rekenaar.</div>
      </aside>
      <div className="main">
        <div className="mobile-top no-print">
          <span className="brand-mark" style={{ width: 32, height: 32, fontSize: 18 }}>E</span>
          <b style={{ flex: 1 }}>Notule-Hulp</b>
          <a href="#/instellings" style={{ color: "#fff", textDecoration: "none" }}>⚙️</a>
        </div>
        <main className="shell">
          {!session.configured && (
            <p className="notice small no-print">Die Groq-sleutel ontbreek nog op Vercel, so transkripsie en AI-teks werk nog nie.</p>
          )}
          {route.name === "home" && <Dashboard />}
          {route.name === "meetings" && <Home />}
          {route.name === "new" && <NewMeeting />}
          {route.name === "meeting" && <MeetingView key={route.id} id={route.id} />}
          {route.name === "kerkblaaie" && <KerkbladList />}
          {route.name === "kerkblad" && <KerkbladEditor key={route.id} id={route.id} />}
          {route.name === "studio" && <Studio key={route.id || "nuut"} id={route.id} />}
          {route.name === "members" && <Members />}
          {route.name === "settings" && <SettingsPage />}
          {route.name === "help" && <Help />}
        </main>
      </div>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) onDone();
    else setErr(d.error || "Kon nie aanmeld nie.");
  };
  return (
    <div className="login">
      <div className="card stack">
        <div className="row">
          <span className="brand-mark">E</span>
          <b className="serif" style={{ fontSize: 22 }}>Notule-Hulp</b>
        </div>
        <form onSubmit={submit} className="stack">
          <label className="field">
            <span>Wagwoord</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
          </label>
          {err && <p className="error small">{err}</p>}
          <button className="btn primary big" disabled={busy || !pw}>{busy ? "Meld aan…" : "Meld aan"}</button>
        </form>
      </div>
    </div>
  );
}
