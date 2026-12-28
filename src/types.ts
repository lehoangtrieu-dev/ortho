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

export type AppMode = "vocab" | "speaking" | "spell" | "write";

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
  hasReview?: boolean;
}

export interface SavedSpeakingReview {
  id: string;
  kind: "speaking";
  date: string;
  part: SpeakingPart | "full";
  topic: string;
  evaluation: SpeakingEvaluation;
  fullMockSummary?: SpeakingFullMockSummary;
  partEvaluations?: Partial<Record<SpeakingPart, SpeakingEvaluation>>;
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

export type WritingTask = 1 | 2;

export interface WritingAttachedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  name: string;
}

export type WritingMapZoneTone =
  | "building"
  | "green"
  | "water"
  | "road"
  | "accent"
  | "plain";

export interface WritingMapZone {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  tone?: WritingMapZoneTone;
}

export interface WritingMapPanel {
  label: string;
  zones: WritingMapZone[];
}

export type WritingDiagramId =
  | "smokery"
  | "flashlight"
  | "solar-water"
  | "wire"
  | "igloo"
  | "chipboard"
  | "paper-recycling";

export type WritingSingleVisual =
  | {
      kind: "line";
      title: string;
      subtitle?: string;
      unit: string;
      xLabels: string[];
      series: { name: string; values: number[] }[];
    }
  | {
      kind: "bar";
      title: string;
      subtitle?: string;
      unit: string;
      categories: string[];
      series: { name: string; values: number[] }[];
    }
  | {
      kind: "table";
      title: string;
      subtitle?: string;
      headers: string[];
      rows: (string | number)[][];
    }
  | {
      kind: "process";
      title: string;
      subtitle?: string;
      loopTo?: number;
      loopLabel?: string;
      steps: { title: string; detail: string; spec?: string }[];
    }
  | {
      kind: "diagram";
      title: string;
      subtitle?: string;
      diagramId: WritingDiagramId;
    }
  | {
      kind: "pie";
      title: string;
      subtitle?: string;
      unit?: string;
      charts: {
        label: string;
        slices: { name: string; value: number }[];
      }[];
    }
  | {
      kind: "map";
      title: string;
      subtitle?: string;
      showCompass?: boolean;
      panels: WritingMapPanel[];
    };

export type WritingTask1Visual =
  | WritingSingleVisual
  | {
      kind: "combo";
      title: string;
      subtitle?: string;
      items: WritingSingleVisual[];
    };

export interface WritingTask1Prompt {
  id: string;
  title: string;
  category:
    | "Line Graph"
    | "Bar Chart"
    | "Table"
    | "Pie Chart"
    | "Process"
    | "Map"
    | "Mixed Chart";
  prompt: string;
  visual: WritingTask1Visual;
  dataSummary: string;
}

export interface WritingTask2Prompt {
  id: string;
  title: string;
  essayType:
    | "Opinion"
    | "Discussion"
    | "Problem & Solution"
    | "Advantages & Disadvantages"
    | "Two-Part";
  prompt: string;
}

export interface WritingDatabase {
  task1: WritingTask1Prompt[];
  task2: WritingTask2Prompt[];
}

export type WritingCorrectionCategory = "grammar" | "vocabulary" | "coherence";

export interface WritingTextSegment {
  text: string;
  isCorrection: boolean;
  corrected?: string;
  category?: WritingCorrectionCategory;
  reason?: string;
}

export interface WritingParagraphReview {
  segments: WritingTextSegment[];
}

export interface WritingCriteriaBands {
  task: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
}

export interface WritingEvaluation {
  overallBand: number;
  criteria: {
    taskAchievement: SpeakingCriteriaScore;
    coherenceAndCohesion: SpeakingCriteriaScore;
    lexicalResource: SpeakingCriteriaScore;
    grammaticalRangeAndAccuracy: SpeakingCriteriaScore;
  };
  strengths: string[];
  improvements: string[];
  paragraphs: WritingParagraphReview[];
  band8Version: string;
  upgradedVocab: string[];
}

export interface WritingHistoryEntry {
  id: string;
  date: string;
  task: WritingTask;
  title: string;
  wordCount: number;
  overallBand: number;
  criteria: WritingCriteriaBands;
  hasReview?: boolean;
}

export interface SavedWritingReview {
  id: string;
  kind: "writing";
  date: string;
  task: WritingTask;
  promptId?: string;
  title: string;
  badge: string;
  prompt: string;
  dataSummary?: string;
  essayText: string;
  wordCount: number;
  evaluation: WritingEvaluation;
}
