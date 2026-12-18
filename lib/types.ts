export type Segment = {
  id: string;
  start: number; // seconds from the start of the recording
  end: number;
  text: string;
};

export type ChunkInfo = {
  index: number;
  start: number; // seconds
  duration: number; // seconds
  done: boolean;
};

export type MeetingStatus =
  | "compressing"
  | "transcribing"
  | "transcribed"
  | "generating"
  | "ready"
  | "error";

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
};

export type TemplateSection = {
  title: string;
  guidance: string;
};

export type Template = {
  id: string;
  name: string;
  heading: string; // text above the minutes, may use {gemeente} {vergadering} {datum} {tyd} {plek}
  sections: TemplateSection[];
  style: string; // general writing instructions
  signature: string; // closing lines, one per line
};

export type Settings = {
  congregation: string;
  secretary: string;
  vocabulary: string; // names and terms Whisper should spell correctly
};
