export type Segment = { id: string; start: number; end: number; text: string };

export type ChunkInfo = { index: number; start: number; duration: number; done: boolean };

export type MeetingStatus = "compressing" | "transcribing" | "transcribed" | "generating" | "ready" | "error";

export type ActionItem = {
  id: string;
  topic: string;
  action: string;
  who: string;
  when: string;
  done: boolean;
};

export type Meeting = {
  id: string;
  title: string;
  date: string; // yyyy-mm-dd
  time: string;
  place: string;
  templateId: string;
  chair: string;
  present: string;
  apologies: string;
  extraNotes: string;
  fileName: string;
  createdAt: number;
  updatedAt: number;
  status: MeetingStatus;
  statusMessage?: string;
  chunks: ChunkInfo[];
  segments: Segment[];
  notuleHtml: string;
  notuleGeneratedAt?: number;
  actions?: ActionItem[];
};

export type TemplateSection = { title: string; actionBy: string; guidance: string };

// One meeting type (Finkom, kerkraad …) and how its minutes look.
export type Template = {
  id: string;
  name: string; // shown in the app
  docTitle: string; // big title on page 1
  footerTitle: string; // second line in the footer of every page
  defaultTime: string;
  defaultPlace: string;
  defaultPresent: string; // one per line
  sections: TemplateSection[];
  style: string;
};

export type Settings = {
  congregation: string;
  secretary: string;
  vocabulary: string;
};

// ---------- Members ----------
export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  birthday: string; // yyyy-mm-dd (year may be 0000 if unknown)
  phone: string;
  active: boolean;
  note?: string;
};

export type Couple = {
  id: string;
  names: string; // "Danie en Ann"
  lastName: string;
  weddingDate: string; // yyyy-mm-dd
  phone: string;
  active: boolean;
  note?: string;
};

// ---------- Church details ----------
export type Church = {
  name: string; // El - Flora Hervormde Gemeente
  coverTitle: string; // three lines on the cover
  minister: string;
  ministerPhone: string;
  scribe: string;
  scribePhone: string;
  officeName: string;
  officeEmail: string;
  officePhone: string;
  address: string;
  vision: string;
  mission: string;
  bankAccountName: string;
  bankName: string;
  bankAccount: string;
  bankBranch: string;
  bankNote: string;
  youtube: string; // @handle
  statsPeriodStart: string; // e.g. "JUN 26"
  statsSince: string; // yyyy-mm-dd – views and shares are counted from this date
};

// ---------- Kerkblad ----------
export type LiturgyLine = { id: string; label: string; value: string; long?: boolean };
export type PersonLine = { id: string; name: string; date?: string; phone: string };
export type DateLine = { id: string; what: string; when: string; time: string; until?: string };
export type Stats = {
  totalViews: string;
  shares: string;
  saViewers: string;
  subscribers: string;
  saPct: string;
  usaPct: string;
};

export type Advert = { id: string; name: string; src: string; builtIn?: boolean };

export type Kerkblad = {
  id: string;
  date: string; // Sunday, yyyy-mm-dd
  coverImage: string; // url or data url
  liturgyTitle: string;
  liturgy: LiturgyLine[];
  prayer: PersonLine[];
  birthdays: PersonLine[];
  anniversaries: PersonLine[];
  statsPrev: Stats;
  statsCur: Stats;
  statsPeriod: string;
  dates: DateLine[];
  page3Extra: string; // optional message at the bottom of page 3
  adIds: string[];
  createdAt: number;
  updatedAt: number;
};

// ---------- WhatsApp / posters ----------
export type PosterKind = "erediens" | "advertensie" | "verjaarsdag" | "skedule";
export type Poster = {
  id: string;
  kind: PosterKind;
  createdAt: number;
  background: string;
  fields: Record<string, string>;
  caption: string;
};
