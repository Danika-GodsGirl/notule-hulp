export default function Help() {
  const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="card stack">
      <h3>{title}</h3>
      {children}
    </div>
  );
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Hulp</div>
          <h1>Hoe werk dit?</h1>
        </div>
      </div>
      <div className="grid2">
        <Box title="📝 Notules">
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">
            <li>Neem die vergadering met die foon op. Sit die foon in die middel van die tafel.</li>
            <li>Kry die opname op die rekenaar en klik <b>Notules → + Nuwe vergadering</b>.</li>
            <li>Kies die soort vergadering (bv. Finkom) – die tyd, plek en wie gewoonlik daar is, word ingevul. Druk <b>Begin</b> en hou die bladsy oop.</li>
            <li>Lees die notule deur, maak reg waar nodig en druk <b>Laai af as Word</b>. Die Word-lêer het presies die El-Flora uitleg.</li>
          </ol>
        </Box>
        <Box title="📰 Kerkblad">
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">
            <li>Klik <b>Kerkblad → + Maak kerkblad</b>. Verlede week se liturgie, gebedsversoeke en datums word oorgedra.</li>
            <li>Verjaarsdae en huweliksherdenkings van die week word uit die lidmaatlys ingevul, en die YouTube-syfers word gehaal.</li>
            <li>Verander die liturgie en wat verder nodig is – jy sien dit dadelik regs.</li>
            <li><b>Druk / stoor as PDF</b> vir die kerk, of <b>Deel op WhatsApp</b> vir die lidmate.</li>
          </ol>
        </Box>
        <Box title="💬 WhatsApp-plakkate">
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">
            <li>Kies die soort plakkaat en tik die leraar se tema of notas in.</li>
            <li>Druk <b>Skryf die teks vir my</b> – dit skryf in Afrikaans in dieselfde styl as altyd.</li>
            <li>Kies ’n agtergrond of druk <b>Maak AI-prent</b>.</li>
            <li>Druk <b>Deel op WhatsApp</b> en kies die gemeentegroep.</li>
          </ol>
        </Box>
        <Box title="🎂 Lidmate">
          <p style={{ margin: 0 }}>Laai die Excel-lyste een keer op. Voeg daarna nuwe lidmate by of verander besonderhede direk in die lys – die kerkblad gebruik altyd die nuutste lys.</p>
        </Box>
      </div>
      <Box title="Goed om te weet">
        <ul style={{ margin: 0, paddingLeft: 20 }} className="stack">
          <li>Die app is gratis. Soms wag dit ’n minuut vir die gratis limiet en gaan dan self voort.</li>
          <li>As die rekenaar afgaan, maak die vergadering weer oop en druk <b>Gaan voort</b>.</li>
          <li>Die transkripsie weet nie wie praat nie – kyk veral na name by voorstelle.</li>
          <li>Alles bly op hierdie rekenaar. Maak gereeld ’n rugsteun onder <b>Instellings</b>.</li>
        </ul>
      </Box>
    </div>
  );
}
