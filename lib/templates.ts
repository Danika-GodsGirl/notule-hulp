import type { Template } from "./types";

// Writing rules taken from the Finkom minutes of November 2026, which are the house style.
const style = `Skryf in formele, korrekte Suid-Afrikaanse Afrikaans (nooit Nederlands of Engels nie), soos in amptelike kerknotules.
Skryf in die derde persoon en die verlede tyd: "Die vergadering het kennis geneem dat …", "Daar is bespreek …", "Daar is voorgestel dat …", "Die komitee het ingestem …".
Skryf volledige, saaklike paragrawe wat die bespreking opsom – nie woord vir woord nie.
Noem bedrae soos gesê, bv. "ongeveer R76 880", en datums voluit, bv. "8 Desember 2026".
Waar 'n saak uit verskeie punte bestaan, skryf elke punt as "Onderwerp: beskrywing" (bv. "Pastorie – studeerkamer: …").
As niks onder 'n item bespreek is nie: "Geen verdere besprekingspunte is onder hierdie item aangemeld nie."
Moet niks byvoeg wat nie in die vergadering gesê is nie. As iets onduidelik is, skryf [onduidelik] of [naam?] sodat die skriba dit kan nagaan.`;

export const DEFAULT_TEMPLATES: Template[] = [
  {
    id: "finkom",
    name: "Finansiële Komitee (Finkom)",
    docTitle: "NOTULE VAN DIE VERGADERING VAN DIE FINANSIËLE KOMITEE",
    footerTitle: "FINANSIELE VERGADERING",
    defaultTime: "12h30",
    defaultPlace: "KONSISTORIE",
    defaultPresent: "Dr Gerhard Nel (Voorsitter)\nChristelle Pretorius\nThom Bosch\nBernice Stevens\nCasper Cloete",
    sections: [
      { title: "FINANSIËLE STATE", actionBy: "KASSIER", guidance: "Maandelikse finansiële state, inkomste teenoor begroting, bankrekeninge, reserwes en groot uitgawes." },
      { title: "FONDSINSAMELING EN PROJEKTE", actionBy: "FINKOM", guidance: "Terugvoer oor fondsinsamelings, geleenthede en projekte met die syfers." },
      { title: "HERSTEL EN ONDERHOUD", actionBy: "FINKOM", guidance: "Herstelwerk en onderhoud aan pastorie, kerkgebou en terrein; kwotasies." },
      { title: "KERKLIKE GOEDERE", actionBy: "FINKOM", guidance: "Kerklike goedere en bates." },
      { title: "ALGEMEEN", actionBy: "FINKOM", guidance: "Ander sake wat bespreek is, elk in 'n eie paragraaf." },
      { title: "ANDER SAKE", actionBy: "FINKOM", guidance: "Enige ander sake en waardering." },
    ],
    style,
  },
  {
    id: "kerkraad",
    name: "Kerkraadsvergadering",
    docTitle: "NOTULE VAN DIE KERKRAADSVERGADERING",
    footerTitle: "KERKRAADSVERGADERING",
    defaultTime: "18h30",
    defaultPlace: "KONSISTORIE",
    defaultPresent: "Dr Gerhard Nel (Voorsitter)\nChristelle Pretorius (Skriba)",
    sections: [
      { title: "SKRIFLESING EN GEBED", actionBy: "DR NEL", guidance: "Wie open met Skriflesing en gebed, en watter gedeelte." },
      { title: "NOTULE VAN DIE VORIGE VERGADERING", actionBy: "SKRIBA", guidance: "Goedkeuring van die vorige notule en sake daaruit." },
      { title: "KORRESPONDENSIE", actionBy: "SKRIBA", guidance: "Inkomende en uitgaande briewe en besluite daaroor." },
      { title: "VERSLAE", actionBy: "KERKRAAD", guidance: "Verslae van die leraar, Finkom en ander kommissies." },
      { title: "NUWE SAKE", actionBy: "KERKRAAD", guidance: "Elke nuwe saak met bespreking en besluit." },
      { title: "ALGEMEEN", actionBy: "KERKRAAD", guidance: "Ander sake." },
    ],
    style,
  },
  {
    id: "algemeen",
    name: "Ander vergadering",
    docTitle: "NOTULE VAN DIE VERGADERING",
    footerTitle: "VERGADERING",
    defaultTime: "",
    defaultPlace: "KONSISTORIE",
    defaultPresent: "",
    sections: [
      { title: "SAKE BESPREEK", actionBy: "", guidance: "Elke saak wat bespreek is as 'n eie item." },
      { title: "ALGEMEEN", actionBy: "", guidance: "Enige ander sake." },
    ],
    style,
  },
];
