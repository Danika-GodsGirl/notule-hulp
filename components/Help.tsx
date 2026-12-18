export default function Help() {
  return (
    <div className="stack">
      <h1 className="serif" style={{ margin: 0 }}>Hoe werk dit?</h1>
      <div className="card stack">
        <ol style={{ margin: 0, paddingLeft: 22 }} className="stack">
          <li>
            <strong>Neem die vergadering op</strong> met die foon. Sit die foon naby die middel van die tafel. Hoe duideliker die klank, hoe beter die
            transkripsie.
          </li>
          <li>
            <strong>Kry die opname op die rekenaar</strong> (WhatsApp-web, e-pos, Google Drive of 'n kabel) en klik <em>+ Nuwe vergadering</em>.
          </li>
          <li>
            <strong>Vul die besonderhede in</strong> – datum, plek, wie teenwoordig was – en druk <em>Begin</em>. Die rekenaar maak die opname eers
            kleiner, dan word dit stukkie vir stukkie getranskribeer, en dan word die notule geskryf. Hou die bladsy oop.
          </li>
          <li>
            <strong>Lees die notule deur</strong> en maak reg waar nodig. Op die <em>Transkripsie</em>-blad kan jy op 'n tyd klik om daardie stukkie
            van die opname te hoor.
          </li>
          <li>
            <strong>Laai af</strong> as Word, of druk / stoor as PDF.
          </li>
        </ol>
      </div>
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Goed om te weet</h3>
        <ul style={{ margin: 0, paddingLeft: 22 }} className="stack">
          <li>Die app is gratis. Soms moet dit 'n minuut wag vir die gratis limiet – dit wag self en gaan dan voort.</li>
          <li>As die rekenaar afgaan of die internet wegval, maak die vergadering weer oop en druk <em>Gaan voort</em>. Klaar dele gaan nie verlore nie.</li>
          <li>Die transkripsie weet nie wie praat nie. Kyk veral na wie voorgestel en gesekondeer het.</li>
          <li>Woorde of name wat gereeld verkeerd uitkom, kan jy by <em>Instellings → Woordelys</em> byvoeg.</li>
          <li>Alles bly op hierdie rekenaar. Maak gereeld 'n rugsteun onder <em>Instellings</em>.</li>
        </ul>
      </div>
    </div>
  );
}
