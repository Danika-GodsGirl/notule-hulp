import type { Template } from "./types";

// Generic starting templates. Replace them with the real NHKA templates under "Instellings".
const commonStyle = `Skryf in formele, korrekte Afrikaans soos in amptelike kerknotules.
Skryf in die derde persoon en die teenwoordige tyd ("Die voorsitter verwelkom…", "Die vergadering besluit…").
Hou dit saaklik en kort: notuleer besprekings opsommend, nie woord vir woord nie.
Skryf elke besluit as 'n aparte reël wat met "Besluit:" begin.
Skryf take as "Aksie:" met wie dit moet doen en teen wanneer, waar dit genoem is.
Noem voorstelle en sekondante by name waar dit uit die transkripsie blyk.
Moet niks byvoeg wat nie in die vergadering gesê is nie. As iets onduidelik is, skryf [onduidelik] of [naam?] sodat die skriba dit kan nagaan.`;

const signature = `______________________________ Voorsitter
______________________________ Skriba
Datum: ______________________`;

export const DEFAULT_TEMPLATES: Template[] = [
  {
    id: "kerkraad",
    name: "Kerkraadsvergadering (voorlopig – vervang met NHKA-sjabloon)",
    heading: `NEDERDUITSCH HERVORMDE KERK VAN AFRIKA
Gemeente {gemeente}
NOTULE VAN DIE {vergadering} GEHOU OP {datum} OM {tyd} TE {plek}`,
    sections: [
      { title: "Opening", guidance: "Wie open met Skriflesing en gebed, en watter Skrifgedeelte gelees is." },
      { title: "Verwelkoming", guidance: "Wie verwelkom die lede en enige spesiale gaste." },
      { title: "Teenwoordig en verskonings", guidance: "Lys die teenwoordiges en die verskonings (gebruik die besonderhede wat verskaf is)." },
      { title: "Konstituering", guidance: "Of die vergadering wettig gekonstitueer is (kworum)." },
      { title: "Goedkeuring van die agenda", guidance: "Of die agenda goedgekeur is en enige byvoegings." },
      { title: "Notule van die vorige vergadering", guidance: "Goedkeuring van die vorige notule, met voorsteller en sekondant, en enige wysigings." },
      { title: "Sake uit die notule", guidance: "Opvolg van sake uit die vorige notule, elk as 'n subpunt." },
      { title: "Korrespondensie", guidance: "Inkomende en uitgaande briewe en hoe daaroor besluit is." },
      { title: "Verslae", guidance: "Verslae van die leraar, kommissies en die finansies, met besluite daaroor." },
      { title: "Nuwe sake", guidance: "Elke nuwe saak as 'n subpunt met bespreking, besluit en aksie." },
      { title: "Datum van die volgende vergadering", guidance: "Datum, tyd en plek van die volgende vergadering." },
      { title: "Afsluiting", guidance: "Wie sluit af met gebed en hoe laat die vergadering verdaag." },
    ],
    style: commonStyle,
    signature,
  },
  {
    id: "kommissie",
    name: "Kommissievergadering (voorlopig)",
    heading: `NEDERDUITSCH HERVORMDE KERK VAN AFRIKA
Gemeente {gemeente}
NOTULE VAN DIE {vergadering} GEHOU OP {datum} OM {tyd} TE {plek}`,
    sections: [
      { title: "Opening", guidance: "Skriflesing en gebed: wie en watter gedeelte." },
      { title: "Teenwoordig en verskonings", guidance: "Teenwoordiges en verskonings." },
      { title: "Notule van die vorige vergadering", guidance: "Goedkeuring en sake daaruit." },
      { title: "Sake vir bespreking", guidance: "Elke saak as 'n subpunt met bespreking, besluit en aksie." },
      { title: "Aanbevelings aan die kerkraad", guidance: "Wat die kommissie aan die kerkraad voorlê." },
      { title: "Volgende vergadering", guidance: "Datum, tyd en plek." },
      { title: "Afsluiting", guidance: "Wie sluit af en hoe laat." },
    ],
    style: commonStyle,
    signature,
  },
  {
    id: "algemeen",
    name: "Ander vergadering (algemeen)",
    heading: `NOTULE VAN DIE {vergadering} GEHOU OP {datum} OM {tyd} TE {plek}`,
    sections: [
      { title: "Opening en verwelkoming", guidance: "Wie open en verwelkom." },
      { title: "Teenwoordig en verskonings", guidance: "Teenwoordiges en verskonings." },
      { title: "Sake bespreek", guidance: "Elke saak as 'n subpunt met bespreking, besluit en aksie." },
      { title: "Algemeen", guidance: "Enige ander sake." },
      { title: "Afsluiting", guidance: "Wie sluit af en hoe laat." },
    ],
    style: commonStyle,
    signature,
  },
];
