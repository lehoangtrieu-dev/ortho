import { useState, useRef, useEffect, useId, Fragment } from "react";
import {
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  Play,
  Square,
  AlertCircle,
  Settings as SettingsIcon,
  Volume2,
  ChevronRight,
  Loader2,
} from "lucide-react";
import type {
  CEFRLevel,
  SpeakingCorrectionCategory,
  SpeakingEvaluation,
  SpeakingFullMockSummary,
  SpeakingPart,
  SpeakingRecordedAnswer,
  SpeakingTranscriptSegment,
} from "../types";
import {
  addCustomWordToSettings,
  getLocalSettings,
  getSpeakingSettings,
} from "../lib/settings";
import { speakText, stopSpeaking } from "../lib/audio";
import {
  getSupertonicStatus,
  isSupertonicVoice,
  subscribeSupertonicStatus,
} from "../lib/supertonic";
import { useAuth } from "../lib/auth";

interface Props {
  part: SpeakingPart;
  evaluation: SpeakingEvaluation | null;
  fullMockSummary?: SpeakingFullMockSummary | null;
  fullMockPartEvaluations?: Partial<Record<SpeakingPart, SpeakingEvaluation>> | null;
  isSavedReview?: boolean;
  recordings: SpeakingRecordedAnswer[];
  wordsIndex: Record<string, CEFRLevel>;
  error: string | null;
  onRetryEvaluation: () => void;
  onRepeatPart: () => void;
  onContinue: () => void;
  onBackToSetup?: () => void;
  onOpenSettings: () => void;
}

const CRITERIA_LABELS = [
  { key: "fluencyAndCoherence", label: "Fluency" },
  { key: "lexicalResource", label: "Vocabulary" },
  { key: "grammaticalRangeAndAccuracy", label: "Grammar" },
  { key: "pronunciation", label: "Pronunciation" },
] as const;

const CATEGORY_STYLES: Record<
  SpeakingCorrectionCategory,
  {
    label: string;
    text: string;
    inlineText: string;
    legendUnderline: string;
  }
> = {
  grammar: {
    label: "Grammar",
    text: "text-orange-600",
    inlineText:
      "text-orange-600 decoration-orange-500 hover:bg-orange-500/8 focus-visible:outline-orange-600",
    legendUnderline: "decoration-orange-500",
  },
  vocabulary: {
    label: "Vocabulary",
    text: "text-violet-600",
    inlineText:
      "text-violet-600 decoration-violet-500 hover:bg-violet-500/8 focus-visible:outline-violet-600",
    legendUnderline: "decoration-violet-500",
  },
  pronunciation: {
    label: "Pronunciation",
    text: "text-sky-600",
    inlineText:
      "text-sky-600 decoration-sky-500 hover:bg-sky-500/8 focus-visible:outline-sky-600",
    legendUnderline: "decoration-sky-500",
  },
};

function formatBand(band: number): string {
  return Number.isFinite(band) ? band.toFixed(1) : "—";
}

function bandBadgeStyle(band: number): string {
  if (band >= 7.5) {
    return "border-emerald-500/40 bg-emerald-50 text-emerald-800";
  }
  if (band >= 6.0) {
    return "border-blue-950/25 bg-blue-950/5 text-blue-950";
  }
  return "border-amber-500/40 bg-amber-50 text-amber-800";
}

function resolveCategory(
  category?: SpeakingCorrectionCategory,
): SpeakingCorrectionCategory {
  if (category && category in CATEGORY_STYLES) return category;
  return "grammar";
}

function needsSpaceBetween(prevText: string, nextText: string): boolean {
  if (!prevText || !nextText) return false;
  if (/\s$/.test(prevText) || /^\s/.test(nextText)) return false;
  if (/[([{"'“‘/—-]$/.test(prevText)) return false;
  if (/^[.,!?;:)\]}"'”’%]/.test(nextText)) return false;
  return true;
}

function findMatchedVocabInPhrase(
  phrase: string,
  wordsIndex: Record<string, CEFRLevel>,
): string[] {
  const cleaned = phrase
    .toLowerCase()
    .replace(/[.,!?;:()[\]"'“”‘’]/g, "")
    .trim();
  if (!cleaned) return [];

  const matches: string[] = [];
  if (wordsIndex[cleaned]) {
    matches.push(cleaned);
    return matches;
  }

  for (const token of cleaned.split(/\s+/)) {
    if (token.length >= 3 && wordsIndex[token] && !matches.includes(token)) {
      matches.push(token);
    }
  }
  return matches.slice(0, 2);
}

interface InlineCorrectionProps {
  popoverId: string;
  segment: SpeakingTranscriptSegment;
  wordsIndex: Record<string, CEFRLevel>;
  addedWords: Set<string>;
  onAddWord: (word: string) => void;
}

const InlineCorrection = ({
  popoverId,
  segment,
  wordsIndex,
  addedWords,
  onAddWord,
}: InlineCorrectionProps) => {
  const category = resolveCategory(segment.category);
  const style = CATEGORY_STYLES[category];
  const original = segment.text.trim();
  const corrected = (segment.corrected ?? "").trim();

  const isSameWordPronunciation =
    category === "pronunciation" &&
    original.length > 0 &&
    (corrected.length === 0 ||
      corrected.toLowerCase() === original.toLowerCase());

  const isDeletionOnly = original.length > 0 && corrected.length === 0 && !isSameWordPronunciation;
  const triggerText = isSameWordPronunciation
    ? original
    : isDeletionOnly
      ? original
      : corrected;

  const matchedWords = findMatchedVocabInPhrase(
    corrected || original,
    wordsIndex,
  );

  return (
    <span className="inline">
      {!isSameWordPronunciation && !isDeletionOnly && original.length > 0 && (
        <>
          <span className="line-through decoration-blue-950/35 text-blue-950/35">
            {original}
          </span>{" "}
        </>
      )}

      <button
        type="button"
        popoverTarget={popoverId}
        className={`inline font-medium underline decoration-dashed decoration-[1.5px] underline-offset-[5px] rounded-xs px-0.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isDeletionOnly
            ? "line-through text-blue-950/45 decoration-orange-500 hover:bg-orange-500/8 focus-visible:outline-orange-600"
            : style.inlineText
        }`}
      >
        {triggerText}
      </button>

      <div
        id={popoverId}
        popover="auto"
        className="correction-popover w-72 max-w-[calc(100vw-2rem)] p-3 rounded-md border border-blue-950/20 bg-white shadow-sm text-left space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[9px] uppercase tracking-widest font-bold ${style.text}`}
          >
            {style.label}
          </span>

          {matchedWords.length > 0 && (
            <div className="flex items-center gap-1.5">
              {matchedWords.map((word) => {
                const isAdded = addedWords.has(word);
                return (
                  <button
                    key={word}
                    type="button"
                    disabled={isAdded}
                    onClick={() => onAddWord(word)}
                    className={`inline-flex items-center gap-1 text-[10px] tracking-wide transition-colors ${
                      isAdded
                        ? "text-emerald-700 cursor-default"
                        : "text-blue-950/60 hover:text-blue-950 cursor-pointer"
                    }`}
                  >
                    {isAdded ? <Check size={10} /> : <Plus size={10} />}
                    <span>{word}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-xs text-blue-950/80 leading-relaxed">
          {segment.reason || (isDeletionOnly ? "Remove extra wording." : "")}
        </p>
      </div>
    </span>
  );
};

export const SpeakingReview = ({
  part,
  evaluation,
  fullMockSummary,
  fullMockPartEvaluations,
  isSavedReview = false,
  recordings,
  wordsIndex,
  error,
  onRetryEvaluation,
  onRepeatPart,
  onContinue,
  onBackToSetup,
  onOpenSettings,
}: Props) => {
  const { user } = useAuth();
  const baseId = useId();
  const [selectedMockPart, setSelectedMockPart] = useState<SpeakingPart>(part);
  const [addedWords, setAddedWords] = useState<Set<string>>(
    () => new Set(getLocalSettings().customWords),
  );
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [speakingSampleIndex, setSpeakingSampleIndex] = useState<number | null>(
    null,
  );
  const [ttsStatus, setTtsStatus] = useState(() => getSupertonicStatus());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsRunIdRef = useRef(0);

  useEffect(() => {
    return subscribeSupertonicStatus(setTtsStatus);
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      ttsRunIdRef.current += 1;
      stopSpeaking();
    };
  }, []);

  const stopSampleSpeech = () => {
    ttsRunIdRef.current += 1;
    stopSpeaking();
    setSpeakingSampleIndex(null);
  };

  const toggleSpeakSample = async (index: number, text?: string) => {
    const clean = text?.trim();
    if (!clean) return;

    if (speakingSampleIndex === index) {
      stopSampleSpeech();
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingIndex(null);
    }

    ttsRunIdRef.current += 1;
    const runId = ttsRunIdRef.current;
    setSpeakingSampleIndex(index);

    const settings = getSpeakingSettings();
    try {
      await speakText(clean, {
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    } finally {
      if (ttsRunIdRef.current === runId) {
        setSpeakingSampleIndex(null);
      }
    }
  };

  const togglePlayRecording = (index: number, url?: string) => {
    if (!url) return;

    stopSampleSpeech();

    if (playingIndex === index && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingIndex(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingIndex(index);
    audio.onended = () => {
      setPlayingIndex(null);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setPlayingIndex(null);
      audioRef.current = null;
    };
    void audio.play();
  };

  const handleAddToOrtho = async (word: string) => {
    const normalized = word.trim().toLowerCase();
    if (!normalized || addedWords.has(normalized)) return;
    await addCustomWordToSettings(normalized, user?.uid);
    setAddedWords((prev) => new Set(prev).add(normalized));
  };

  // Error screen (recordings are preserved so the user can retry without re-speaking)
  if (error || !evaluation) {
    const isKeyError =
      error?.toLowerCase().includes("api key") ||
      error?.toLowerCase().includes("settings");

    return (
      <div className="w-full max-w-xl mx-auto text-center py-8">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-rose-200 bg-rose-50 text-rose-600 mb-5">
          <AlertCircle size={22} />
        </div>
        <h2 className="text-xl font-bold text-blue-950 mb-2">Review failed</h2>
        <p className="text-sm text-blue-950/65 leading-relaxed mb-8">
          {error || "Something went wrong."}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {isKeyError && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-blue-950 bg-blue-950 text-white text-xs uppercase tracking-widest hover:bg-blue-900 transition-colors cursor-pointer"
            >
              <SettingsIcon size={14} />
              Settings
            </button>
          )}
          <button
            type="button"
            onClick={onRetryEvaluation}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-blue-950/30 bg-blue-950/5 text-blue-950 text-xs uppercase tracking-widest hover:bg-blue-950/10 transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            Retry
          </button>
          <button
            type="button"
            onClick={onRepeatPart}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-dashed border-blue-950/25 text-blue-950/60 text-xs uppercase tracking-widest hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
          >
            Repeat
          </button>
        </div>
      </div>
    );
  }

  const hasMultiPartMock = Boolean(
    fullMockSummary &&
      fullMockPartEvaluations &&
      Object.keys(fullMockPartEvaluations).length > 1,
  );
  const displayedPart: SpeakingPart =
    hasMultiPartMock && fullMockPartEvaluations?.[selectedMockPart]
      ? selectedMockPart
      : part;
  const displayedEvaluation =
    hasMultiPartMock && fullMockPartEvaluations?.[displayedPart]
      ? fullMockPartEvaluations[displayedPart]!
      : evaluation;
  const displayedRecordings = displayedPart === part ? recordings : [];

  const nextLabel =
    part === 1 ? "Part 2" : part === 2 ? "Part 3" : "New Test";

  return (
    <div className="w-full max-w-4xl mx-auto text-left py-4 space-y-10">
      {/* Combined Full Mock Summary (Parts 1–3) */}
      {fullMockSummary && (
        <div className="p-5 sm:p-6 rounded-md border border-blue-950/20 bg-blue-950/[0.025] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-widest text-blue-950/50">
                Full Mock · Parts 1–3
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-blue-950 tracking-tight mt-1">
                Overall Result
              </h2>
            </div>

            <div
              className={`inline-flex items-baseline gap-3 px-5 py-2.5 rounded-md border ${bandBadgeStyle(fullMockSummary.overallBand)}`}
            >
              <span className="text-[10px] uppercase tracking-widest opacity-70">
                Overall
              </span>
              <span className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
                {formatBand(fullMockSummary.overallBand)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-blue-950/10">
            {fullMockSummary.parts.map((p) => {
              const selectable = Boolean(fullMockPartEvaluations?.[p.part]);
              const isSelected = selectable && displayedPart === p.part;

              if (selectable) {
                return (
                  <button
                    key={p.part}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      stopSampleSpeech();
                      setSelectedMockPart(p.part);
                    }}
                    className={`p-3 rounded-md border flex items-baseline justify-between gap-2 transition-colors cursor-pointer text-left ${
                      isSelected
                        ? "border-blue-950 bg-blue-950 text-white"
                        : "border-blue-950/15 bg-white text-blue-950 hover:border-blue-950/45"
                    }`}
                  >
                    <span
                      className={`text-[10px] uppercase tracking-widest ${
                        isSelected ? "text-white/75" : "text-blue-950/55"
                      }`}
                    >
                      Part {p.part}
                    </span>
                    <span className="text-sm sm:text-base font-black tabular-nums">
                      {formatBand(p.overallBand)}
                    </span>
                  </button>
                );
              }

              return (
                <div
                  key={p.part}
                  className="p-3 rounded-md border border-blue-950/15 bg-white flex items-baseline justify-between gap-2"
                >
                  <span className="text-[10px] uppercase tracking-widest text-blue-950/55">
                    Part {p.part}
                  </span>
                  <span className="text-sm sm:text-base font-black text-blue-950 tabular-nums">
                    {formatBand(p.overallBand)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-blue-950/65 tabular-nums">
            <span>
              Fluency{" "}
              <strong className="text-blue-950">
                {formatBand(fullMockSummary.criteria.fluency)}
              </strong>
            </span>
            <span>
              Vocabulary{" "}
              <strong className="text-blue-950">
                {formatBand(fullMockSummary.criteria.vocabulary)}
              </strong>
            </span>
            <span>
              Grammar{" "}
              <strong className="text-blue-950">
                {formatBand(fullMockSummary.criteria.grammar)}
              </strong>
            </span>
            <span>
              Pronunciation{" "}
              <strong className="text-blue-950">
                {formatBand(fullMockSummary.criteria.pronunciation)}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Header & Estimated Overall Band */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-blue-950/15">
        <div>
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Part {displayedPart}
            {isSavedReview ? " · Saved Review" : ""}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-blue-950 tracking-tight mt-1">
            Review
          </h2>
        </div>

        <div
          className={`inline-flex items-baseline gap-3 px-5 py-3 rounded-md border ${bandBadgeStyle(displayedEvaluation.overallBand)}`}
        >
          <span className="text-[10px] uppercase tracking-widest opacity-70">
            Band
          </span>
          <span className="text-3xl sm:text-4xl font-black tracking-tight">
            {formatBand(displayedEvaluation.overallBand)}
          </span>
        </div>
      </div>

      {/* 4 Official IELTS Criteria */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CRITERIA_LABELS.map(({ key, label }) => {
          const score = displayedEvaluation.criteria[key];
          return (
            <div
              key={key}
              className="p-4 rounded-md border border-blue-950/15 bg-blue-950/2 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-widest font-bold text-blue-950/75">
                  {label}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold border ${bandBadgeStyle(score.band)}`}
                >
                  {formatBand(score.band)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-blue-950/70 leading-relaxed">
                {score.feedback}
              </p>
            </div>
          );
        })}
      </div>

      {/* Strengths & Key Improvements */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {displayedEvaluation.strengths.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-[10px] uppercase tracking-widest font-bold text-emerald-700">
              Strengths
            </h3>
            <ul className="space-y-2">
              {displayedEvaluation.strengths.map((item, i) => (
                <li
                  key={i}
                  className="text-xs sm:text-sm text-blue-950/80 border-l-2 border-emerald-500/50 pl-3 py-0.5 leading-relaxed"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {displayedEvaluation.improvements.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-[10px] uppercase tracking-widest font-bold text-amber-700">
              To Improve
            </h3>
            <ul className="space-y-2">
              {displayedEvaluation.improvements.map((item, i) => (
                <li
                  key={i}
                  className="text-xs sm:text-sm text-blue-950/80 border-l-2 border-amber-500/50 pl-3 py-0.5 leading-relaxed"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Inline Annotated Transcript */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-950/15 pb-3">
          <h3 className="text-xs uppercase tracking-widest font-bold text-blue-950/70">
            Transcript
          </h3>

          <div className="flex flex-wrap items-center gap-4 text-[10px] uppercase tracking-widest text-blue-950/55">
            {(
              ["grammar", "vocabulary", "pronunciation"] as SpeakingCorrectionCategory[]
            ).map((cat) => (
              <span
                key={cat}
                className={`underline decoration-dashed decoration-[1.5px] underline-offset-4 ${CATEGORY_STYLES[cat].text} ${CATEGORY_STYLES[cat].legendUnderline}`}
              >
                {CATEGORY_STYLES[cat].label}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {displayedEvaluation.answers.map((answerReview, qIdx) => {
            const clip = displayedRecordings[qIdx];
            const isPlaying = playingIndex === qIdx;
            const segments = answerReview.segments ?? [];

            const matchableVocab = Array.from(
              new Set(
                (answerReview.upgradedVocab ?? [])
                  .map((w) => w.trim().toLowerCase())
                  .filter((w) => Boolean(wordsIndex[w])),
              ),
            );

            return (
              <div
                key={qIdx}
                className="p-5 rounded-md border border-blue-950/15 bg-white space-y-3.5"
              >
                {/* Question Header + Audio Playback */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="text-[10px] uppercase tracking-widest text-blue-950/40 font-bold shrink-0">
                      {displayedPart === 2 ? "Cue Card" : `Q${qIdx + 1}`}
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-blue-950">
                      {answerReview.question}
                    </h4>
                  </div>

                  {clip && (
                    <button
                      type="button"
                      onClick={() =>
                        togglePlayRecording(qIdx, clip.audio.objectUrl)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer shrink-0"
                    >
                      {isPlaying ? <Square size={10} /> : <Play size={10} />}
                      <span>
                        {isPlaying
                          ? "Stop"
                          : `Play (${clip.audio.durationSec}s)`}
                      </span>
                    </button>
                  )}
                </div>

                {/* Inline Diff Paragraph */}
                <div className="text-xs sm:text-sm text-blue-950/90 leading-[2.1]">
                  {segments.map((seg, sIdx) => {
                    const prev = sIdx > 0 ? segments[sIdx - 1] : null;
                    const prevDisplay = prev
                      ? prev.isCorrection
                        ? (prev.corrected?.trim() || prev.text.trim())
                        : prev.text
                      : "";
                    const currDisplay = seg.isCorrection
                      ? (seg.text.trim() || seg.corrected?.trim() || "")
                      : seg.text;

                    const spacer =
                      prev && needsSpaceBetween(prevDisplay, currDisplay)
                        ? " "
                        : "";

                    if (!seg.isCorrection) {
                      return (
                        <Fragment key={sIdx}>
                          {spacer}
                          {seg.text}
                        </Fragment>
                      );
                    }

                    const popoverId = `${baseId}-corr-${qIdx}-${sIdx}`;
                    return (
                      <Fragment key={sIdx}>
                        {spacer}
                        <InlineCorrection
                          popoverId={popoverId}
                          segment={seg}
                          wordsIndex={wordsIndex}
                          addedWords={addedWords}
                          onAddWord={(w) => void handleAddToOrtho(w)}
                        />
                      </Fragment>
                    );
                  })}
                </div>

                {/* Matched Ortho Vocabulary Quick-Add */}
                {matchableVocab.length > 0 && (
                  <div className="pt-2.5 border-t border-dashed border-blue-950/10 flex flex-wrap items-center gap-1.5">
                    {matchableVocab.map((word) => {
                      const isAdded = addedWords.has(word);
                      const lvl = wordsIndex[word];

                      return (
                        <button
                          key={word}
                          type="button"
                          disabled={isAdded}
                          onClick={() => void handleAddToOrtho(word)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] tracking-wide border transition-colors ${
                            isAdded
                              ? "border-emerald-600/30 text-emerald-700 cursor-default"
                              : "border-blue-950/20 text-blue-950/75 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                          }`}
                        >
                          {isAdded ? <Check size={10} /> : <Plus size={10} />}
                          <span>{word}</span>
                          {lvl && (
                            <span className="opacity-45 text-[9px]">{lvl}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Collapsible Band 8 Rewrite */}
                {answerReview.band8Version?.trim() && (
                  <details className="group pt-2.5 border-t border-dashed border-blue-950/10">
                    <summary className="list-none flex items-center justify-between gap-2 cursor-pointer select-none text-[10px] uppercase tracking-widest text-blue-950/55 hover:text-blue-950 transition-colors [&::-webkit-details-marker]:hidden">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <ChevronRight
                          size={12}
                          className="transition-transform group-open:rotate-90"
                        />
                        <span>Band 8</span>
                      </span>
                    </summary>

                    <div className="mt-3 pl-3.5 border-l-2 border-blue-950/20 space-y-2.5">
                      <p className="text-xs sm:text-sm text-blue-950/85 leading-[1.9]">
                        {answerReview.band8Version}
                      </p>

                      {(() => {
                        const isActive = speakingSampleIndex === qIdx;
                        const isGenerating =
                          isActive &&
                          isSupertonicVoice(getSpeakingSettings().voiceURI) &&
                          (ttsStatus.state === "loading" ||
                            ttsStatus.state === "synthesizing");

                        return (
                          <button
                            type="button"
                            onClick={() =>
                              void toggleSpeakSample(
                                qIdx,
                                answerReview.band8Version,
                              )
                            }
                            aria-busy={isGenerating}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] uppercase tracking-widest transition-colors cursor-pointer ${
                              isGenerating
                                ? "border-blue-950/35 bg-blue-950/5 text-blue-950"
                                : "border-blue-950/20 text-blue-950/65 hover:border-blue-950/50 hover:text-blue-950"
                            }`}
                          >
                            {isGenerating ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : isActive ? (
                              <Square size={10} />
                            ) : (
                              <Volume2 size={11} />
                            )}
                            <span>
                              {isGenerating
                                ? ttsStatus.message || "Generating..."
                                : isActive
                                  ? "Stop"
                                  : "Listen"}
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Bar */}
      <div className="pt-6 border-t border-blue-950/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {isSavedReview && onBackToSetup ? (
          <button
            type="button"
            onClick={onBackToSetup}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md border border-blue-950/20 text-blue-950 text-xs uppercase tracking-widest hover:bg-blue-950/5 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            Back
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onRepeatPart}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md border border-dashed border-blue-950/30 text-blue-950/70 text-xs uppercase tracking-widest hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              Repeat
            </button>

            <button
              type="button"
              onClick={onContinue}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs uppercase tracking-widest font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              <span>{nextLabel}</span>
              <ArrowRight size={14} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
