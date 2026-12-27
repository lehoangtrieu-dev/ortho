import { useEffect, useRef, useState } from "react";
import {
  Volume2,
  ArrowRight,
  RotateCcw,
  Loader2,
  Heart,
  BookOpen,
  MessageSquareQuote,
  Check,
  Plus,
} from "lucide-react";
import {
  blankExampleSentence,
  SPELL_MAX_LIVES,
  useSpellSession,
} from "../hooks/useSpellSession";
import { ExaminerOrb, type OrbState } from "./ExaminerOrb";
import Input from "./Input";
import { addCustomWordToSettings, getLocalSettings } from "../lib/settings";
import { useAuth } from "../lib/auth";

interface Props {
  session: ReturnType<typeof useSpellSession>;
}

export const SpellMode = ({ session }: Props) => {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const lastShakenMissCountRef = useRef(0);
  const [addedWords, setAddedWords] = useState<Set<string>>(
    () => new Set(getLocalSettings().customWords),
  );

  const {
    isLoading,
    phase,
    score,
    best,
    isNewBest,
    livesLeft,
    currentWord,
    input,
    setInput,
    lastAttempt,
    lastResult,
    showDefinition,
    revealDefinition,
    showSentence,
    missedWords,
    isSpeaking,
    examinerAnalyser,
    isTtsBusy,
    ttsStatusMessage,
    startRun,
    submitAnswer,
    continueAfterFeedback,
    replayWord,
    speakWord,
    speakSentence,
  } = session;

  // Play Vocab's horizontal shake on every new miss (unless finishing with a new high score)
  useEffect(() => {
    if (missedWords.length === 0) {
      lastShakenMissCountRef.current = 0;
      return;
    }
    if (missedWords.length <= lastShakenMissCountRef.current) return;
    lastShakenMissCountRef.current = missedWords.length;

    if (phase === "gameover" && isNewBest && score > 0) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    containerRef.current?.animate(
      [
        { transform: "translateX(0px)" },
        { transform: "translateX(-10px)" },
        { transform: "translateX(10px)" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-2px)" },
        { transform: "translateX(2px)" },
        { transform: "translateX(0px)" },
      ],
      { duration: 250, easing: "ease-in-out" },
    );
  }, [missedWords.length, phase, isNewBest, score]);

  // Allow Enter to advance after wrong feedback
  useEffect(() => {
    if (phase !== "feedback" || lastResult !== "incorrect") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        continueAfterFeedback();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, lastResult, continueAfterFeedback]);

  const handleAddWord = async (word: string) => {
    const normalized = word.trim().toLowerCase();
    if (!normalized || addedWords.has(normalized)) return;
    await addCustomWordToSettings(normalized, user?.uid);
    setAddedWords((prev) => new Set(prev).add(normalized));
  };

  if (isLoading) {
    return (
      <div className="my-auto flex flex-col items-center gap-4">
        <Loader2 size={48} className="text-blue-950/25 animate-spin" />
        <p className="text-xs uppercase tracking-widest text-blue-950/45">
          Loading...
        </p>
      </div>
    );
  }

  // GAME OVER
  if (phase === "gameover") {
    return (
      <div
        ref={containerRef}
        className="w-full max-w-xl mx-auto text-center space-y-8 py-4"
      >
        <div className="space-y-2">
          <span
            className={`text-[10px] uppercase tracking-widest font-bold ${
              isNewBest && score > 0 ? "text-emerald-700" : "text-blue-950/45"
            }`}
          >
            {isNewBest && score > 0 ? "New Best" : "Run Over"}
          </span>
          <div className="text-5xl sm:text-6xl font-black text-blue-950 tracking-tight tabular-nums">
            {score}
          </div>
          <p className="text-xs uppercase tracking-widest text-blue-950/50">
            Best · {best}
          </p>
        </div>

        {/* Missed words breakdown */}
        {missedWords.length > 0 && (
          <div className="text-left space-y-3">
            <span className="block text-[10px] uppercase tracking-widest text-blue-950/45">
              Missed
            </span>

            <div className="space-y-2.5">
              {missedWords.map(({ entry, attempt }, idx) => {
                const key = entry.w.trim().toLowerCase();
                const isAdded = addedWords.has(key);

                return (
                  <div
                    key={`${entry.level}-${entry.id}-${idx}`}
                    className="p-4 rounded-md border border-blue-950/15 bg-white space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="text-sm sm:text-base font-bold text-blue-950">
                          {entry.w}
                        </span>
                        <span className="text-xs line-through text-rose-600/75">
                          {attempt}
                        </span>
                        <span className="text-xs text-blue-950/45">
                          {entry.ipa}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Listen to ${entry.w}`}
                          onClick={() => void speakWord(entry.w)}
                          className="p-1 rounded-sm border border-blue-950/15 text-blue-950/55 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
                        >
                          <Volume2 size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => void handleAddWord(key)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] tracking-wide border transition-colors ${
                            isAdded
                              ? "border-emerald-600/30 text-emerald-700 cursor-default"
                              : "border-blue-950/20 text-blue-950/75 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                          }`}
                        >
                          {isAdded ? <Check size={10} /> : <Plus size={10} />}
                          <span>{isAdded ? "Added" : "Add to Vocab"}</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-blue-950/65 leading-relaxed">
                      <span className="text-blue-950/40 mr-1.5">
                        {entry.pos}
                      </span>
                      {entry.defn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={startRun}
            className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md bg-blue-950 text-white text-xs uppercase tracking-widest font-bold hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    );
  }

  // PLAYING & FEEDBACK
  const sentenceHint = currentWord ? blankExampleSentence(currentWord) : "";
  const isWrongFeedback = phase === "feedback" && lastResult === "incorrect";
  const isRightFeedback = phase === "feedback" && lastResult === "correct";
  const inputStatus: "unanswered" | "correct" | "incorrect" =
    phase === "playing"
      ? "unanswered"
      : isRightFeedback
        ? "correct"
        : "incorrect";

  const currentKey = currentWord?.w.trim().toLowerCase() ?? "";
  const isCurrentAdded = currentKey ? addedWords.has(currentKey) : false;

  const orbState: OrbState = isTtsBusy
    ? "thinking"
    : isSpeaking
      ? "speaking"
      : "idle";

  return (
    <div
      ref={containerRef}
      className="w-full max-w-xl mx-auto text-center space-y-6 py-4"
    >
      {/* Audio-Reactive Orb (same size as Speaking) */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={replayWord}
          aria-label="Play word audio"
          title="Replay word"
          className="rounded-full cursor-pointer active:scale-[0.97] transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-950"
        >
          <ExaminerOrb
            state={orbState}
            analyser={orbState === "speaking" ? examinerAnalyser : null}
            className="size-56 sm:size-64"
          />
        </button>

        <span className="min-h-4 text-[10px] uppercase tracking-widest text-blue-950/45">
          {isTtsBusy
            ? ttsStatusMessage || "Generating..."
            : currentWord
              ? `${currentWord.level} · ${currentWord.pos}`
              : ""}
        </span>
      </div>

      {/* Vocab-style Smooth Caret Input */}
      <div className="space-y-3">
        <div
          className={`inline-flex items-baseline justify-center border-b-2 pb-1 px-2 text-2xl sm:text-4xl font-bold transition-colors ${
            isRightFeedback
              ? "border-emerald-500 text-emerald-700"
              : isWrongFeedback
                ? "border-rose-500 text-rose-600"
                : "border-blue-950/25 text-blue-950 focus-within:border-blue-950"
          }`}
        >
          <Input
            key={currentWord ? `${currentWord.level}-${currentWord.id}` : "spell"}
            placeholder="type..."
            status={inputStatus}
            maxLength={32}
            input={input}
            setInput={setInput}
            onSubmit={submitAnswer}
          />
        </div>

        {/* Feedback Reveal */}
        {isWrongFeedback && currentWord && (
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="text-xl sm:text-2xl font-black text-blue-950">
                {currentWord.w}
              </span>
              <span className="text-xs text-blue-950/45">
                {currentWord.ipa}
              </span>
            </div>
            <p className="text-xs text-blue-950/65 max-w-md mx-auto leading-relaxed">
              {currentWord.defn}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                disabled={isCurrentAdded}
                onClick={() => void handleAddWord(currentKey)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-[10px] tracking-wide border transition-colors ${
                  isCurrentAdded
                    ? "border-emerald-600/30 text-emerald-700 cursor-default"
                    : "border-blue-950/20 text-blue-950/70 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                }`}
              >
                {isCurrentAdded ? <Check size={10} /> : <Plus size={10} />}
                <span>{isCurrentAdded ? "Added" : "Add to Vocab"}</span>
              </button>

              <button
                type="button"
                onClick={continueAfterFeedback}
                className="inline-flex items-center gap-1.5 px-5 py-1.5 rounded-md bg-blue-950 text-white text-[10px] uppercase tracking-widest font-bold hover:bg-blue-900 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        )}

        {isRightFeedback && currentWord && (
          <p className="text-xs uppercase tracking-widest text-emerald-700 font-bold">
            {currentWord.ipa}
          </p>
        )}
      </div>

      {/* Hints & Check Action while playing */}
      {phase === "playing" && currentWord && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={replayWord}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/65 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
            >
              <Volume2 size={12} />
              <span>Replay</span>
            </button>

            <button
              type="button"
              onClick={revealDefinition}
              disabled={showDefinition}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-[10px] uppercase tracking-widest transition-colors ${
                showDefinition
                  ? "border-blue-950/10 text-blue-950/35 cursor-default"
                  : "border-blue-950/20 text-blue-950/65 hover:border-blue-950/50 hover:text-blue-950 cursor-pointer"
              }`}
            >
              <BookOpen size={12} />
              <span>Definition</span>
            </button>

            {sentenceHint && (
              <button
                type="button"
                onClick={speakSentence}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-950/20 text-[10px] uppercase tracking-widest text-blue-950/65 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
              >
                <MessageSquareQuote size={12} />
                <span>Sentence</span>
              </button>
            )}
          </div>

          {(showDefinition || showSentence) && (
            <div className="max-w-md mx-auto p-3.5 rounded-md border border-dashed border-blue-950/15 bg-blue-950/2 text-left space-y-2">
              {showDefinition && (
                <p className="text-xs text-blue-950/80 leading-relaxed">
                  <span className="text-[10px] uppercase tracking-widest text-blue-950/45 mr-2">
                    {currentWord.pos}
                  </span>
                  {currentWord.defn}
                </p>
              )}
              {showSentence && sentenceHint && (
                <p className="text-xs text-blue-950/70 leading-relaxed border-t border-dashed border-blue-950/10 pt-2 first:border-t-0 first:pt-0">
                  “{sentenceHint}”
                </p>
              )}
            </div>
          )}

          <div>
            <button
              type="button"
              disabled={input.trim().length === 0}
              onClick={submitAnswer}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md bg-blue-950 text-white text-xs uppercase tracking-widest font-bold hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <span>Check</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile lives indicator */}
      <div
        aria-label={`${livesLeft} of ${SPELL_MAX_LIVES} lives left`}
        className="sm:hidden flex items-center justify-center gap-1.5 pt-1"
      >
        {Array.from({ length: SPELL_MAX_LIVES }, (_, i) => (
          <Heart
            key={i}
            size={13}
            className={
              i < livesLeft
                ? "text-rose-500 fill-rose-500"
                : "text-blue-950/15"
            }
          />
        ))}
      </div>

      {lastAttempt && <span className="sr-only">{lastAttempt}</span>}
    </div>
  );
};
