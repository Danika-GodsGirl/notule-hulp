"use client";
import { useEffect, useState } from "react";
import { askPersistentStorage } from "@/lib/db";
import Home from "./Home";
import NewMeeting from "./NewMeeting";
import MeetingView from "./MeetingView";
import SettingsPage from "./SettingsPage";
import Help from "./Help";

type Route = { name: "home" } | { name: "new" } | { name: "meeting"; id: string } | { name: "settings" } | { name: "help" };

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, "");
  if (h === "nuut") return { name: "new" };
  if (h === "instellings") return { name: "settings" };
  if (h === "hulp") return { name: "help" };
  if (h.startsWith("v/")) return { name: "meeting", id: h.slice(2) };
  return { name: "home" };
}

export const go = (path: string) => {
  window.location.hash = path;
};

export default function App() {
  const [session, setSession] = useState<{ authed: boolean; configured: boolean } | null>(null);
  const [route, setRoute] = useState<Route>({ name: "home" });

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => setSession({ authed: false, configured: true }));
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
  if (!session.authed) return <Login configured={session.configured} onDone={() => setSession({ ...session, authed: true })} />;

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="brand-mark">N</span> Notule-Hulp
        </a>
        <nav>
          <a className={`btn ghost ${route.name === "home" ? "active" : ""}`} href="#/">Vergaderings</a>
          <a className={`btn ghost ${route.name === "settings" ? "active" : ""}`} href="#/instellings">Instellings</a>
          <a className={`btn ghost ${route.name === "help" ? "active" : ""}`} href="#/hulp">Hulp</a>
        </nav>
      </header>
      <main className="shell">
        {route.name === "home" && <Home />}
        {route.name === "new" && <NewMeeting />}
        {route.name === "meeting" && <MeetingView key={route.id} id={route.id} />}
        {route.name === "settings" && <SettingsPage />}
        {route.name === "help" && <Help />}
      </main>
    </>
  );
}

function Login({ configured, onDone }: { configured: boolean; onDone: () => void }) {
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
        <div className="brand">
          <span className="brand-mark">N</span> Notule-Hulp
        </div>
        <p className="muted">Van vergadering-opname na notule – in Afrikaans.</p>
        {!configured && <p className="notice small">Die app is nog nie heeltemal opgestel nie: die Groq-sleutel of wagwoord ontbreek op Vercel.</p>}
        <form onSubmit={submit} className="stack">
          <label className="field">
            <span>Wagwoord</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
          </label>
          {err && <p className="error small">{err}</p>}
          <button className="btn primary big" disabled={busy || !pw}>{busy ? "Meld aan…" : "Meld aan"}</button>
        </form>
      </div>
    </div>
  );
}
