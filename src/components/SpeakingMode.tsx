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
  ChevronLeft,
} from "lucide-react";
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

export const SpeakingMode = ({ session, onOpenSettings }: Props) => {
  const {
    database,
    wordsIndex,
    isLoading,
    part,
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
    audioLevel,
    recordings,
    evaluation,
    error,
    selectPart,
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
    backToSetup,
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
    const info = PART_INFO[part];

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
            const active = part === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => selectPart(p)}
                className={`px-4 py-2 rounded-sm text-xs uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                  active
                    ? "bg-blue-950 text-white font-bold"
                    : "text-blue-950/60 hover:text-blue-950"
                }`}
              >
                Part {p}
              </button>
            );
          })}
        </div>

        {/* Topic / Cue Card Picker */}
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
      </div>
    );
  }

  // EVALUATING STAGE
  if (phase === "evaluating") {
    return (
      <div className="my-auto flex flex-col items-center text-center gap-4 py-12">
        <Loader2 size={48} className="text-blue-950/30 animate-spin" />
        <p className="text-xs uppercase tracking-widest text-blue-950/55">
          Reviewing Part {part}...
        </p>
      </div>
    );
  }

  // REVIEW STAGE
  if (phase === "review") {
    return (
      <SpeakingReview
        part={part}
        evaluation={evaluation}
        recordings={recordings}
        wordsIndex={wordsIndex}
        error={error}
        onRetryEvaluation={() => void retryEvaluation()}
        onRepeatPart={() => void repeatCurrentPart()}
        onContinue={() => void continueToNextPart()}
        onOpenSettings={onOpenSettings}
      />
    );
  }

  // ACTIVE INTERVIEW STAGE: examiner | prep | recording
  const isLastPrompt = currentPromptIndex >= prompts.length - 1;
  const barMultipliers = [0.45, 0.75, 1.0, 0.85, 1.0, 0.7, 0.45];

  return (
    <div className="w-full max-w-2xl mx-auto text-center space-y-8 py-4">
      {/* Top Status Strip */}
      <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-blue-950/50">
        <button
          type="button"
          onClick={backToSetup}
          className="inline-flex items-center gap-1 hover:text-blue-950 transition-colors cursor-pointer"
        >
          <ChevronLeft size={13} />
          <span>Exit</span>
        </button>

        <span>
          Part {part}
          {part !== 2 && prompts.length > 0
            ? ` · ${currentPromptIndex + 1} / ${prompts.length}`
            : ""}
        </span>

        <span className="truncate max-w-36 sm:max-w-52 text-right">
          {currentPrompt?.topicLabel}
        </span>
      </div>

      {/* Prompt Display: Part 2 Cue Card OR Part 1/3 Hidden-by-default Question */}
      {currentPrompt?.cueCard ? (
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
        <div className="space-y-4">
          <div className="min-h-20 flex flex-col items-center justify-center px-4">
            {showText ? (
              <p className="text-xl sm:text-2xl font-bold text-blue-950 leading-snug">
                {currentPrompt?.question}
              </p>
            ) : (
              <p className="text-xs uppercase tracking-widest text-blue-950/35">
                {phase === "examiner" ? "Listening..." : "Hidden"}
              </p>
            )}
          </div>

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
      )}

      {/* Phase-specific Interactive Area */}
      {phase === "examiner" && (
        <div className="pt-4 flex flex-col items-center gap-5">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-blue-950/15 bg-blue-950/3 text-xs text-blue-950/75">
            <Volume2 size={15} className="animate-pulse text-blue-950" />
            <span>Speaking...</span>
          </div>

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
        <div className="space-y-6 pt-2">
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

          {/* Live Voice Activity Visualizer + Timer */}
          <div className="flex flex-col items-center gap-3">
            <div
              aria-hidden="true"
              className="flex items-center justify-center gap-1.5 h-10"
            >
              {barMultipliers.map((mult, idx) => {
                const heightPx = Math.max(6, Math.round(6 + audioLevel * 32 * mult));
                return (
                  <span
                    key={idx}
                    style={{ height: `${heightPx}px` }}
                    className="w-1.5 rounded-full bg-rose-500 transition-[height] duration-75"
                  />
                );
              })}
            </div>

            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-rose-600 font-bold tabular-nums">
              <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
              <span>{formatTimer(recordingSeconds)}</span>
              {part === 2 && (
                <span className="text-blue-950/40 font-normal">/ 2:00</span>
              )}
            </div>
          </div>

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
