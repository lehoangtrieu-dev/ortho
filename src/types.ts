export interface DictionaryEntry {
  id: number;
  w: string;
  level: CEFRLevel;
  ipa: string;
  top: TopicCode[];
  col: string[];
  pos: string;
  pat: string;
  defn: string;
  syn: string[];
  ex: string[];
}

export interface CardProgress {
  level: CEFRLevel;
  wordId: number;
  reps: number;
  interval: number;
  easeFactor: number;
  dueDate: string;
}

export type CEFRLevel = "A1" | "A2" | "B1" | "B2" | "C1";

export type TopicCode = (typeof TOPIC_CODES)[number];

export const TOPIC_CODES = [
  "EDU",
  "ENV",
  "HEA",
  "COM",
  "TEC",
  "BUS",
  "SOC",
  "CUL",
  "ART",
  "LAW",
  "DAT",
  "COH",
] as const;

export const TOPIC_MAPPING = {
  EDU: "Education & Learning",
  ENV: "Environment & Nature",
  HEA: "Health & Fitness",
  COM: "Media & Communication",
  TEC: "Technology & Science",
  BUS: "Work & Business",
  SOC: "Society & Social Issues",
  CUL: "Travel, Tourism & Culture",
  ART: "Art & Architecture",
  LAW: "Government & Law",
  DAT: "Data & Trends",
  COH: "Discourse & Cohesion",
};

export type AppMode = "vocab" | "speaking" | "spell";

export type SpeakingPart = 1 | 2 | 3;

export interface SpeakingPart1Topic {
  id: number;
  topic: string;
  isCore: boolean;
  questions: string[];
}

export interface SpeakingCueCard {
  title: string;
  bullets: string[];
}

export interface SpeakingPart2And3Set {
  id: number;
  cueCard: SpeakingCueCard;
  part3Questions: string[];
}

export interface SpeakingDatabase {
  part1: SpeakingPart1Topic[];
  sets: SpeakingPart2And3Set[];
}

export interface SpeakingPromptItem {
  id: string;
  question: string;
  topicLabel: string;
  cueCard?: SpeakingCueCard;
}

export interface RecordedAudio {
  blob: Blob;
  objectUrl: string;
  base64: string;
  mimeType: string;
  durationSec: number;
}

export interface SpeakingRecordedAnswer {
  prompt: SpeakingPromptItem;
  audio: RecordedAudio;
}

export interface SpeakingCriteriaScore {
  band: number;
  feedback: string;
}

export type SpeakingCorrectionCategory =
  | "grammar"
  | "vocabulary"
  | "pronunciation";

export interface SpeakingTranscriptSegment {
  text: string;
  isCorrection: boolean;
  corrected?: string;
  category?: SpeakingCorrectionCategory;
  reason?: string;
}

export interface SpeakingAnswerReview {
  question: string;
  segments: SpeakingTranscriptSegment[];
  band8Version?: string;
  upgradedVocab: string[];
}

export interface SpeakingEvaluation {
  overallBand: number;
  criteria: {
    fluencyAndCoherence: SpeakingCriteriaScore;
    lexicalResource: SpeakingCriteriaScore;
    grammaticalRangeAndAccuracy: SpeakingCriteriaScore;
    pronunciation: SpeakingCriteriaScore;
  };
  strengths: string[];
  improvements: string[];
  answers: SpeakingAnswerReview[];
}

export interface SpeakingCriteriaBands {
  fluency: number;
  vocabulary: number;
  grammar: number;
  pronunciation: number;
}

export interface SpeakingHistoryEntry {
  id: string;
  date: string;
  part: SpeakingPart | "full";
  topic: string;
  overallBand: number;
  criteria: SpeakingCriteriaBands;
}

export interface SpeakingMockPartResult {
  part: SpeakingPart;
  topic: string;
  overallBand: number;
  criteria: SpeakingCriteriaBands;
}

export interface SpeakingFullMockSummary {
  overallBand: number;
  criteria: SpeakingCriteriaBands;
  parts: SpeakingMockPartResult[];
}

export interface GeminiModelOption {
  id: string;
  label: string;
}

export const FALLBACK_GEMINI_MODELS: GeminiModelOption[] = [
  { id: "gemini-pro-latest", label: "Gemini Pro Latest" },
  { id: "gemini-flash-latest", label: "Gemini Flash Latest" },
  { id: "gemini-flash-lite-latest", label: "Gemini Flash-Lite Latest" },
];

export interface SpeakingSettings {
  geminiApiKey: string;
  geminiModel: string;
  speechRate: number;
  voiceURI: string;
}
