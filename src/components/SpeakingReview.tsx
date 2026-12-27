import { useState, useRef, useEffect } from "react";
import {
  RotateCcw,
  ArrowRight,
  Check,
  Plus,
  Play,
  Square,
  AlertCircle,
  Settings as SettingsIcon,
} from "lucide-react";
import type {
  CEFRLevel,
  SpeakingEvaluation,
  SpeakingPart,
  SpeakingRecordedAnswer,
} from "../types";
import { addCustomWordToSettings, getLocalSettings } from "../lib/settings";
import { useAuth } from "../lib/auth";

interface Props {
  part: SpeakingPart;
  evaluation: SpeakingEvaluation | null;
  recordings: SpeakingRecordedAnswer[];
  wordsIndex: Record<string, CEFRLevel>;
  error: string | null;
  onRetryEvaluation: () => void;
  onRepeatPart: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

const CRITERIA_LABELS = [
  { key: "fluencyAndCoherence", label: "Fluency" },
  { key: "lexicalResource", label: "Vocabulary" },
  { key: "grammaticalRangeAndAccuracy", label: "Grammar" },
  { key: "pronunciation", label: "Pronunciation" },
] as const;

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

export const SpeakingReview = ({
  part,
  evaluation,
  recordings,
  wordsIndex,
  error,
  onRetryEvaluation,
  onRepeatPart,
  onContinue,
  onOpenSettings,
}: Props) => {
  const { user } = useAuth();
  const [addedWords, setAddedWords] = useState<Set<string>>(
    () => new Set(getLocalSettings().customWords),
  );
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePlayRecording = (index: number, url?: string) => {
    if (!url) return;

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
        <h2 className="text-xl font-bold text-blue-950 mb-2">
          Review failed
        </h2>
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

  const nextLabel =
    part === 1 ? "Part 2" : part === 2 ? "Part 3" : "New Test";

  return (
    <div className="w-full max-w-4xl mx-auto text-left py-4 space-y-10">
      {/* Header & Estimated Overall Band */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-blue-950/15">
        <div>
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Part {part}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-blue-950 tracking-tight mt-1">
            Review
          </h2>
        </div>

        <div
          className={`inline-flex items-baseline gap-3 px-5 py-3 rounded-md border ${bandBadgeStyle(evaluation.overallBand)}`}
        >
          <span className="text-[10px] uppercase tracking-widest opacity-70">
            Band
          </span>
          <span className="text-3xl sm:text-4xl font-black tracking-tight">
            {formatBand(evaluation.overallBand)}
          </span>
        </div>
      </div>

      {/* 4 Official IELTS Criteria */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CRITERIA_LABELS.map(({ key, label }) => {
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

      {/* Sentence-by-sentence breakdown: Corrected ABOVE Original */}
      <div className="space-y-8">
        <div className="border-b border-blue-950/15 pb-3">
          <h3 className="text-xs uppercase tracking-widest font-bold text-blue-950/70">
            Transcript
          </h3>
        </div>

        {evaluation.answers.map((answerReview, qIdx) => {
          const clip = recordings[qIdx];
          const isPlaying = playingIndex === qIdx;

          return (
            <div key={qIdx} className="space-y-4">
              {/* Question Header + Audio Playback */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[10px] uppercase tracking-widest text-blue-950/40 font-bold">
                    {part === 2 ? "Cue Card" : `Q${qIdx + 1}`}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
                  >
                    {isPlaying ? <Square size={10} /> : <Play size={10} />}
                    <span>
                      {isPlaying ? "Stop" : `Play (${clip.audio.durationSec}s)`}
                    </span>
                  </button>
                )}
              </div>

              {/* Sentence cards */}
              <div className="space-y-3">
                {answerReview.sentences.map((sent, sIdx) => {
                  const matchableVocab = (sent.upgradedVocab ?? []).filter(
                    (w) => Boolean(wordsIndex[w.trim().toLowerCase()]),
                  );

                  return (
                    <div
                      key={sIdx}
                      className={`p-4 rounded-md border space-y-2.5 ${
                        sent.hasErrors
                          ? "border-blue-950/15 bg-white"
                          : "border-emerald-500/25 bg-emerald-50/30"
                      }`}
                    >
                      {/* Corrected / Band 8+ sentence ABOVE */}
                      <div className="space-y-1">
                        <span
                          className="inline-block text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full border border-emerald-500/35 bg-emerald-50 text-emerald-700"
                        >
                          {sent.hasErrors ? "Corrected" : "Good"}
                        </span>
                        <p className="text-sm sm:text-base font-semibold text-blue-950 leading-relaxed">
                          {sent.corrected}
                        </p>
                      </div>

                      {/* Original spoken sentence BELOW */}
                      {sent.hasErrors && (
                        <div className="pt-2 border-t border-dashed border-blue-950/10 space-y-1">
                          <span className="inline-block text-[9px] uppercase tracking-widest text-rose-600/80 font-semibold">
                            Original
                          </span>
                          <p className="text-xs sm:text-sm text-rose-700/80 leading-relaxed">
                            {sent.original}
                          </p>
                        </div>
                      )}

                      {/* Explanation + 1-click Add to Ortho */}
                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-blue-950/60 leading-relaxed">
                          {sent.explanation}
                        </p>

                        {matchableVocab.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {matchableVocab.map((word) => {
                              const key = word.trim().toLowerCase();
                              const isAdded = addedWords.has(key);
                              const lvl = wordsIndex[key];

                              return (
                                <button
                                  key={key}
                                  type="button"
                                  disabled={isAdded}
                                  onClick={() => handleAddToOrtho(key)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] tracking-wide border transition-colors ${
                                    isAdded
                                      ? "border-emerald-500/30 bg-emerald-50 text-emerald-700 cursor-default"
                                      : "border-blue-950/25 bg-blue-950/3 text-blue-950 hover:border-blue-950 hover:bg-blue-950/8 cursor-pointer"
                                  }`}
                                >
                                  {isAdded ? (
                                    <Check size={10} />
                                  ) : (
                                    <Plus size={10} />
                                  )}
                                  <span>{key}</span>
                                  {lvl && (
                                    <span className="opacity-50 text-[9px]">
                                      {lvl}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Repeat or Continue Action Bar */}
      <div className="pt-6 border-t border-blue-950/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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
      </div>
    </div>
  );
};
