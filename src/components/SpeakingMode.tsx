import { useState } from "react";
import {
  Mic,
  Volume2,
  Eye,
  EyeOff,
  RotateCcw,
  Shuffle,
  ArrowRight,
  Loader2,
  KeyRound,
  Square,
  X,
  ChevronRight,
} from "lucide-react";
import { ExaminerOrb, type OrbState } from "./ExaminerOrb";
import type { SpeakingPart } from "../types";
import { getSpeakingSettings } from "../lib/settings";
import { useSpeakingSession } from "../hooks/useSpeakingSession";
import { SpeakingReview } from "./SpeakingReview";

interface Props {
  session: ReturnType<typeof useSpeakingSession>;
  onOpenSettings: () => void;
}

const PART_INFO: Record<
  SpeakingPart,
  { title: string; subtitle: string }
> = {
  1: {
    title: "Part 1",
    subtitle: "Interview · 4–5 min",
  },
  2: {
    title: "Part 2",
    subtitle: "Cue card · 1 min prep, 2 min talk",
  },
  3: {
    title: "Part 3",
    subtitle: "Discussion · 4–5 min",
  },
};

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export const SpeakingMode = ({ session, onOpenSettings }: Props) => {
  const [showAllHistory, setShowAllHistory] = useState(false);

  const {
    database,
    wordsIndex,
    isLoading,
    part,
    isFullMock,
    phase,
    selectedPart1TopicId,
    setSelectedPart1TopicId,
    selectedSetId,
    setSelectedSetId,
    prompts,
    currentPrompt,
    currentPromptIndex,
    showText,
    toggleShowText,
    prepSecondsLeft,
    prepNotes,
    setPrepNotes,
    recordingSeconds,
    micAnalyser,
    examinerAnalyser,
    isSpeaking,
    isTtsBusy,
    ttsStatusMessage,
    recordings,
    evaluation,
    fullMockSummary,
    fullMockPartEvaluations,
    isViewingSavedReview,
    loadingReviewId,
    history,
    error,
    selectPart,
    selectFullMock,
    openHistoryEntry,
    removeHistoryEntry,
    backToSetup,
    shuffleSelection,
    startPart,
    replayQuestion,
    skipExaminerToAnswer,
    startRecordingNow,
    rerecordCurrent,
    finishCurrentAnswer,
    retryEvaluation,
    repeatCurrentPart,
    continueToNextPart,
  } = session;

  const hasApiKey = Boolean(getSpeakingSettings().geminiApiKey.trim());

  if (isLoading || !database) {
    return (
      <div className="my-auto flex flex-col items-center gap-4">
        <Loader2 size={48} className="text-blue-950/25 animate-spin" />
        <p className="text-xs uppercase tracking-widest text-blue-950/45">
          Loading...
        </p>
      </div>
    );
  }

  // SETUP LOBBY
  if (phase === "setup") {
    const info = isFullMock
      ? { title: "Full Mock", subtitle: "Parts 1–3 · ~12 min" }
      : PART_INFO[part];

    const avgBand =
      history.length > 0
        ? (
            history.reduce((sum, item) => sum + item.overallBand, 0) /
            history.length
          ).toFixed(1)
        : null;
    const visibleHistory = showAllHistory ? history : history.slice(0, 4);

    return (
      <div className="w-full max-w-xl mx-auto text-center space-y-8 py-4">
        <div className="space-y-2">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Speaking
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-blue-950 tracking-tight">
            {info.title}
          </h1>
          <p className="text-xs sm:text-sm text-blue-950/55">{info.subtitle}</p>
        </div>

        {/* Part Selector */}
        <div
          role="group"
          aria-label="Choose speaking part"
          className="inline-flex rounded-md border border-blue-950/15 bg-blue-950/3 p-1 gap-1"
        >
          {([1, 2, 3] as SpeakingPart[]).map((p) => {
            const active = !isFullMock && part === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => selectPart(p)}
                className={`px-3.5 sm:px-4 py-2 rounded-sm text-xs uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                  active
                    ? "bg-blue-950 text-white font-bold"
                    : "text-blue-950/60 hover:text-blue-950"
                }`}
              >
                Part {p}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={isFullMock}
            onClick={selectFullMock}
            className={`px-3.5 sm:px-4 py-2 rounded-sm text-xs uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
              isFullMock
                ? "bg-blue-950 text-white font-bold"
                : "text-blue-950/60 hover:text-blue-950"
            }`}
          >
            Full
          </button>
        </div>

        {/* Topic / Cue Card Picker (hidden in Full Mock since topics are auto-selected) */}
        {!isFullMock && (
          <div className="w-full max-w-sm mx-auto text-left space-y-2">
            <label
              htmlFor="speaking-topic-select"
              className="block text-[10px] uppercase tracking-widest text-blue-950/50"
            >
              {part === 1 ? "Topic" : "Cue Card"}
            </label>
            <div className="flex items-center gap-2">
              {part === 1 ? (
                <select
                  id="speaking-topic-select"
                  value={selectedPart1TopicId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedPart1TopicId(
                      val === "random" ? "random" : Number(val),
                    );
                  }}
                  className="w-full flex-1 min-w-0 truncate px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-xs sm:text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer"
                >
                  <option value="random">Random mix</option>
                  {database.part1.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.topic}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="speaking-topic-select"
                  value={selectedSetId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedSetId(val === "random" ? "random" : Number(val));
                  }}
                  className="w-full flex-1 min-w-0 truncate px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-xs sm:text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer"
                >
                  <option value="random">Random</option>
                  {database.sets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.cueCard.title}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={shuffleSelection}
                aria-label="Random topic"
                title="Random topic"
                className="p-2.5 rounded-md border border-blue-950/20 text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              >
                <Shuffle size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Missing Gemini API Key Banner */}
        {!hasApiKey && (
          <div className="w-full max-w-sm mx-auto px-4 py-3 rounded-md border border-amber-500/35 bg-amber-50/60 text-left flex items-center justify-between gap-3">
            <p className="text-xs text-amber-900 flex items-center gap-2">
              <KeyRound size={14} className="shrink-0" />
              <span>Gemini API key not set</span>
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-md border border-amber-600/40 bg-white text-amber-900 text-[10px] uppercase tracking-widest font-bold hover:bg-amber-100/50 transition-colors cursor-pointer shrink-0"
            >
              Settings
            </button>
          </div>
        )}

        {/* Microphone / general error */}
        {error && (
          <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-4 py-2.5">
            {error}
          </p>
        )}

        {/* Start Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => void startPart()}
            className="inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-md bg-blue-950 text-white text-xs sm:text-sm uppercase tracking-widest font-bold hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
          >
            <Mic size={16} />
            <span>Start</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Recent Band History */}
        {history.length > 0 && (
          <div className="w-full max-w-sm mx-auto pt-2 text-left space-y-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-blue-950/45">
              <span>Recent</span>
              {avgBand && (
                <span className="tabular-nums">
                  Avg{" "}
                  <strong className="text-blue-950 font-bold">{avgBand}</strong>
                </span>
              )}
            </div>

            <div className="divide-y divide-blue-950/10 border-y border-blue-950/10">
              {visibleHistory.map((item) => {
                const isLoadingItem = loadingReviewId === item.id;
                const clickable = Boolean(item.hasReview);

                return (
                  <div
                    key={item.id}
                    className="group py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    {clickable ? (
                      <button
                        type="button"
                        disabled={Boolean(loadingReviewId)}
                        onClick={() => void openHistoryEntry(item)}
                        className="min-w-0 flex-1 text-left rounded-xs hover:text-blue-950 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-blue-950/50 shrink-0">
                            {item.part === "full" ? "Full" : `P${item.part}`}
                          </span>
                          <span className="text-blue-950/85 group-hover:text-blue-950 truncate">
                            {item.topic}
                          </span>
                        </div>
                        <span className="text-[10px] text-blue-950/40">
                          {formatShortDate(item.date)} · F{" "}
                          {item.criteria.fluency.toFixed(1)} · V{" "}
                          {item.criteria.vocabulary.toFixed(1)} · G{" "}
                          {item.criteria.grammar.toFixed(1)} · P{" "}
                          {item.criteria.pronunciation.toFixed(1)}
                        </span>
                      </button>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-blue-950/50 shrink-0">
                            {item.part === "full" ? "Full" : `P${item.part}`}
                          </span>
                          <span className="text-blue-950/85 truncate">
                            {item.topic}
                          </span>
                        </div>
                        <span className="text-[10px] text-blue-950/40">
                          {formatShortDate(item.date)} · F{" "}
                          {item.criteria.fluency.toFixed(1)} · V{" "}
                          {item.criteria.vocabulary.toFixed(1)} · G{" "}
                          {item.criteria.grammar.toFixed(1)} · P{" "}
                          {item.criteria.pronunciation.toFixed(1)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {clickable ? (
                        <button
                          type="button"
                          disabled={Boolean(loadingReviewId)}
                          onClick={() => void openHistoryEntry(item)}
                          aria-label={`Open review for ${item.topic}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-blue-950/15 bg-blue-950/3 hover:border-blue-950/40 text-blue-950 font-bold text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span>{item.overallBand.toFixed(1)}</span>
                          {isLoadingItem ? (
                            <Loader2 size={11} className="animate-spin text-blue-950/50" />
                          ) : (
                            <ChevronRight size={11} className="text-blue-950/40" />
                          )}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-sm border border-blue-950/15 bg-blue-950/3 text-blue-950 font-bold text-xs tabular-nums">
                          {item.overallBand.toFixed(1)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeHistoryEntry(item.id)}
                        aria-label="Remove entry"
                        className="p-1 text-blue-950/25 hover:text-rose-600 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {history.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className="text-[10px] uppercase tracking-widest text-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
              >
                {showAllHistory ? "Show less" : `Show all (${history.length})`}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // REVIEW STAGE
  if (phase === "review") {
    return (
      <SpeakingReview
        part={part}
        evaluation={evaluation}
        fullMockSummary={fullMockSummary}
        fullMockPartEvaluations={fullMockPartEvaluations}
        isSavedReview={isViewingSavedReview}
        recordings={recordings}
        wordsIndex={wordsIndex}
        error={error}
        onRetryEvaluation={() => void retryEvaluation()}
        onRepeatPart={() => void repeatCurrentPart()}
        onContinue={() => void continueToNextPart()}
        onBackToSetup={backToSetup}
        onOpenSettings={onOpenSettings}
      />
    );
  }

  // ACTIVE INTERVIEW STAGE: examiner | prep | recording | evaluating
  const isLastPrompt = currentPromptIndex >= prompts.length - 1;

  let orbState: OrbState = "idle";
  if (phase === "evaluating") {
    orbState = "thinking";
  } else if (isSpeaking || phase === "examiner") {
    orbState = isTtsBusy ? "thinking" : "speaking";
  } else if (phase === "recording") {
    orbState = "listening";
  }

  const orbAnalyser =
    orbState === "speaking"
      ? examinerAnalyser
      : orbState === "listening"
        ? micAnalyser
        : null;

  const orbSizeClass =
    part === 2 && phase !== "evaluating"
      ? "size-40 sm:size-48"
      : "size-56 sm:size-64";

  return (
    <div className="w-full max-w-2xl mx-auto text-center space-y-6 py-4">
      {/* Audio-Reactive Examiner Orb */}
      <div className="flex flex-col items-center gap-3">
        <ExaminerOrb
          state={orbState}
          analyser={orbAnalyser}
          className={orbSizeClass}
        />

        <div className="min-h-5 flex items-center justify-center">
          {phase === "evaluating" ? (
            <span className="text-xs uppercase tracking-widest text-blue-950/55">
              Reviewing Part {part}...
            </span>
          ) : orbState === "thinking" ? (
            <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
              {ttsStatusMessage || "Loading..."}
            </span>
          ) : orbState === "speaking" ? (
            <span className="text-[10px] uppercase tracking-widest text-blue-950/50">
              Speaking
            </span>
          ) : phase === "recording" && orbState === "listening" ? (
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-rose-600 font-bold tabular-nums">
              <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
              <span>{formatTimer(recordingSeconds)}</span>
              {part === 2 && (
                <span className="text-blue-950/40 font-normal">/ 2:00</span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Prompt Display: Part 2 Cue Card OR Part 1/3 Hidden-by-default Question */}
      {phase !== "evaluating" &&
        (currentPrompt?.cueCard ? (
          <div className="p-6 rounded-md border border-blue-950/20 bg-blue-950/2 text-left space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-bold text-blue-950 leading-snug">
                {currentPrompt.cueCard.title}
              </h2>
              <button
                type="button"
                onClick={() => void replayQuestion()}
                aria-label="Replay cue card audio"
                className="p-2 rounded-md border border-blue-950/15 text-blue-950/60 hover:text-blue-950 hover:border-blue-950/40 transition-colors cursor-pointer shrink-0"
              >
                <Volume2 size={16} />
              </button>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-widest text-blue-950/50">
                You should say:
              </p>
              <ul className="space-y-1.5 text-sm sm:text-base text-blue-950/85">
                {currentPrompt.cueCard.bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-blue-950/35">•</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {showText && (
              <p className="text-lg sm:text-2xl font-bold text-blue-950 leading-snug px-4">
                {currentPrompt?.question}
              </p>
            )}

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void replayQuestion()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/65 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
              >
                <Volume2 size={12} />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={toggleShowText}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/65 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
              >
                {showText ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>{showText ? "Hide" : "Show"}</span>
              </button>
            </div>
          </div>
        ))}

      {/* Phase-specific Interactive Area */}
      {phase === "examiner" && (
        <div className="pt-1 flex justify-center">
          <button
            type="button"
            onClick={() => void skipExaminerToAnswer()}
            className="px-6 py-2.5 rounded-md border border-dashed border-blue-950/30 text-blue-950/60 text-xs uppercase tracking-widest hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
          >
            Skip
          </button>
        </div>
      )}

      {phase === "prep" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-blue-950/65">
            <span className="uppercase tracking-widest text-[10px]">Prep</span>
            <span className="font-bold text-base text-blue-950 tabular-nums">
              {formatTimer(prepSecondsLeft)}
            </span>
          </div>

          <textarea
            value={prepNotes}
            onChange={(e) => setPrepNotes(e.target.value)}
            rows={4}
            placeholder="Notes..."
            aria-label="Part 2 preparation notes"
            className="w-full p-3.5 rounded-md border border-blue-950/20 bg-white text-sm text-blue-950 placeholder:text-blue-950/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 resize-y"
          />

          <button
            type="button"
            onClick={() => void startRecordingNow()}
            className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md bg-blue-950 text-white text-xs uppercase tracking-widest font-bold hover:bg-blue-900 transition-colors cursor-pointer"
          >
            <Mic size={15} />
            <span>Record</span>
          </button>
        </div>
      )}

      {phase === "recording" && (
        <div className="space-y-5">
          {/* Show Part 2 notes while speaking if the user wrote any */}
          {part === 2 && prepNotes.trim().length > 0 && (
            <div className="p-3.5 rounded-md border border-dashed border-blue-950/20 bg-blue-950/2 text-left">
              <span className="block text-[9px] uppercase tracking-widest text-blue-950/45 mb-1">
                Notes
              </span>
              <p className="text-xs sm:text-sm text-blue-950/75 whitespace-pre-wrap leading-relaxed">
                {prepNotes}
              </p>
            </div>
          )}

          {/* Re-record & Submit / Next controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void rerecordCurrent()}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-md border border-dashed border-blue-950/25 text-blue-950/60 text-xs uppercase tracking-widest hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Redo</span>
            </button>

            <button
              type="button"
              onClick={() => void finishCurrentAnswer()}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-md border border-blue-950 bg-blue-950 text-white text-xs uppercase tracking-widest font-bold hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer"
            >
              {isLastPrompt ? <Square size={13} /> : <ArrowRight size={14} />}
              <span>{isLastPrompt ? "Finish" : "Next"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
