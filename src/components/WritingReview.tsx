import { useState, useId, Fragment } from "react";
import {
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  AlertCircle,
  Settings as SettingsIcon,
  ChevronRight,
  Pencil,
} from "lucide-react";
import type {
  CEFRLevel,
  WritingCorrectionCategory,
  WritingEvaluation,
  WritingTextSegment,
} from "../types";
import type { ActiveWritingPrompt } from "../hooks/useWritingSession";
import { addCustomWordToSettings, getLocalSettings } from "../lib/settings";
import { useAuth } from "../lib/auth";

interface Props {
  activePrompt: ActiveWritingPrompt;
  wordCount: number;
  evaluation: WritingEvaluation | null;
  isSavedReview?: boolean;
  wordsIndex: Record<string, CEFRLevel>;
  error: string | null;
  onRetryEvaluation: () => void;
  onEditEssay: () => void;
  onNewPrompt: () => void;
  onOpenSettings: () => void;
}

const CATEGORY_STYLES: Record<
  WritingCorrectionCategory,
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
  coherence: {
    label: "Coherence",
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
  category?: WritingCorrectionCategory,
): WritingCorrectionCategory {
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
  segment: WritingTextSegment;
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

  const isSameTextNote =
    original.length > 0 &&
    corrected.length > 0 &&
    corrected.toLowerCase() === original.toLowerCase();
  const isDeletionOnly = original.length > 0 && corrected.length === 0;
  const triggerText =
    isSameTextNote || isDeletionOnly ? original : corrected;

  const matchedWords = findMatchedVocabInPhrase(
    corrected || original,
    wordsIndex,
  );

  return (
    <span className="inline">
      {!isSameTextNote && !isDeletionOnly && original.length > 0 && (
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
          {segment.reason || (isDeletionOnly ? "Remove redundant wording." : "")}
        </p>
      </div>
    </span>
  );
};

export const WritingReview = ({
  activePrompt,
  wordCount,
  evaluation,
  isSavedReview = false,
  wordsIndex,
  error,
  onRetryEvaluation,
  onEditEssay,
  onNewPrompt,
  onOpenSettings,
}: Props) => {
  const { user } = useAuth();
  const baseId = useId();
  const [addedWords, setAddedWords] = useState<Set<string>>(
    () => new Set(getLocalSettings().customWords),
  );

  const handleAddToOrtho = async (word: string) => {
    const normalized = word.trim().toLowerCase();
    if (!normalized || addedWords.has(normalized)) return;
    await addCustomWordToSettings(normalized, user?.uid);
    setAddedWords((prev) => new Set(prev).add(normalized));
  };

  // Error screen (essay text is preserved so user can retry or edit)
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
            onClick={onEditEssay}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-dashed border-blue-950/25 text-blue-950/60 text-xs uppercase tracking-widest hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
          >
            <Pencil size={13} />
            Back to Essay
          </button>
        </div>
      </div>
    );
  }

  const criteriaLabels = [
    {
      key: "taskAchievement",
      label: activePrompt.task === 1 ? "Task Achievement" : "Task Response",
    },
    { key: "coherenceAndCohesion", label: "Coherence" },
    { key: "lexicalResource", label: "Vocabulary" },
    { key: "grammaticalRangeAndAccuracy", label: "Grammar" },
  ] as const;

  const matchableVocab = Array.from(
    new Set(
      (evaluation.upgradedVocab ?? [])
        .map((w) => w.trim().toLowerCase())
        .filter((w) => Boolean(wordsIndex[w])),
    ),
  );

  const band8Paragraphs = (evaluation.band8Version ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="w-full max-w-4xl mx-auto text-left py-4 space-y-10">
      {/* Header & Estimated Band */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-blue-950/15">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Task {activePrompt.task} · {activePrompt.badge} · {wordCount} words
            {isSavedReview ? " · Saved Review" : ""}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-blue-950 tracking-tight mt-1">
            Review
          </h2>
          <p className="text-xs text-blue-950/55 mt-1 leading-relaxed">
            {isSavedReview ? activePrompt.prompt : activePrompt.title}
          </p>
        </div>

        <div
          className={`inline-flex items-baseline gap-3 px-5 py-3 rounded-md border shrink-0 ${bandBadgeStyle(evaluation.overallBand)}`}
        >
          <span className="text-[10px] uppercase tracking-widest opacity-70">
            Band
          </span>
          <span className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
            {formatBand(evaluation.overallBand)}
          </span>
        </div>
      </div>

      {/* 4 Official IELTS Writing Criteria */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {criteriaLabels.map(({ key, label }) => {
          const score = evaluation.criteria[key];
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
                  className={`px-2 py-0.5 rounded-full text-xs font-bold border tabular-nums ${bandBadgeStyle(score.band)}`}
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

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {evaluation.strengths.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-[10px] uppercase tracking-widest font-bold text-emerald-700">
              Strengths
            </h3>
            <ul className="space-y-2">
              {evaluation.strengths.map((item, i) => (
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

        {evaluation.improvements.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-[10px] uppercase tracking-widest font-bold text-amber-700">
              To Improve
            </h3>
            <ul className="space-y-2">
              {evaluation.improvements.map((item, i) => (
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

      {/* Inline Annotated Essay */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-950/15 pb-3">
          <h3 className="text-xs uppercase tracking-widest font-bold text-blue-950/70">
            Essay
          </h3>

          <div className="flex flex-wrap items-center gap-4 text-[10px] uppercase tracking-widest text-blue-950/55">
            {(
              ["grammar", "vocabulary", "coherence"] as WritingCorrectionCategory[]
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

        <div className="p-5 sm:p-6 rounded-md border border-blue-950/15 bg-white space-y-5">
          {/* Paragraphs with inline diffs */}
          <div className="space-y-4 text-xs sm:text-sm text-blue-950/90 leading-[2.1]">
            {(evaluation.paragraphs ?? []).map((para, pIdx) => {
              const segments = para.segments ?? [];
              return (
                <p key={pIdx}>
                  {segments.map((seg, sIdx) => {
                    const prev = sIdx > 0 ? segments[sIdx - 1] : null;
                    const prevDisplay = prev
                      ? prev.isCorrection
                        ? prev.corrected?.trim() || prev.text.trim()
                        : prev.text
                      : "";
                    const currDisplay = seg.isCorrection
                      ? seg.text.trim() || seg.corrected?.trim() || ""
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

                    const popoverId = `${baseId}-wcorr-${pIdx}-${sIdx}`;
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
                </p>
              );
            })}
          </div>

          {/* Matched Ortho Vocabulary Quick-Add */}
          {matchableVocab.length > 0 && (
            <div className="pt-3 border-t border-dashed border-blue-950/10 flex flex-wrap items-center gap-1.5">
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
          {band8Paragraphs.length > 0 && (
            <details className="group pt-3 border-t border-dashed border-blue-950/10">
              <summary className="list-none flex items-center justify-between gap-2 cursor-pointer select-none text-[10px] uppercase tracking-widest text-blue-950/55 hover:text-blue-950 transition-colors [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <ChevronRight
                    size={12}
                    className="transition-transform group-open:rotate-90"
                  />
                  <span>Band 8</span>
                </span>
              </summary>

              <div className="mt-3 pl-3.5 border-l-2 border-blue-950/20 space-y-3 text-xs sm:text-sm text-blue-950/85 leading-[1.9]">
                {band8Paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>

      {/* Action Bar */}
      <div className="pt-6 border-t border-blue-950/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onEditEssay}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md border border-dashed border-blue-950/30 text-blue-950/70 text-xs uppercase tracking-widest hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
        >
          <Pencil size={13} />
          Edit & Resubmit
        </button>

        <button
          type="button"
          onClick={onNewPrompt}
          className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs uppercase tracking-widest font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
        >
          {isSavedReview ? (
            <>
              <ArrowLeft size={14} />
              <span>Back</span>
            </>
          ) : (
            <>
              <span>New Prompt</span>
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
