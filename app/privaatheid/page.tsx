export const metadata = { title: "Privaatheid · Notule-Hulp" };

export default function Privacy() {
  return (
    <main className="shell" style={{ maxWidth: 760 }}>
      <div className="card stack">
        <h1 className="serif" style={{ margin: 0 }}>Privaatheidsbeleid</h1>
        <p className="muted">Notule-Hulp – kerkkantoor-hulp vir die NHKA-gemeente El-Flora, Discovery.</p>
        <p>
          Notule-Hulp help die kerkkantoor om notules, die kerkblad en WhatsApp-plakkate voor te berei. Alle inligting (vergaderings, notules,
          lidmaatlyste, kerkblaaie) word slegs in die blaaier op die gebruiker se eie rekenaar gestoor en nie op ’n bediener bewaar nie.
        </p>
        <p>
          <b>Opnames:</b> klank word op die rekenaar kleiner gemaak en in stukke na Groq gestuur om dit te transkribeer. Die teks word na Groq gestuur om
          die notule te skryf. Notule-Hulp bewaar nie die klank of teks op ’n bediener nie.
        </p>
        <p>
          <b>YouTube:</b> as die kanaaleienaar die kanaal koppel, lees Notule-Hulp slegs die kanaal se totale kyke, shares en intekenaars (lees-alleen-toegang) om
          dit op die kerkblad te wys. Die koppeling word slegs op die gebruiker se rekenaar gestoor en kan enige tyd onder Instellings ontkoppel word, of
          by <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>. Geen YouTube-data word met derdes gedeel of verkoop nie.
        </p>
        <p>
          <b>Lidmaatinligting</b> word slegs vir kerklike doeleindes gebruik, in ooreenstemming met POPIA.
        </p>
        <p>Navrae: elflora@nhk.co.za</p>
        <hr style={{ border: "none", borderTop: "1px solid var(--line)" }} />
        <p className="small muted">
          English summary: Notule-Hulp stores all data only in the user&apos;s own browser. Audio and text are sent to Groq for transcription and drafting. If the
          channel owner links YouTube, the app reads only the channel&apos;s view, share and subscriber totals (read-only) to show them in the church
          newsletter; nothing is stored on a server or shared with third parties. Access can be revoked at any time at myaccount.google.com/permissions.
        </p>
      </div>
    </main>
  );
}
