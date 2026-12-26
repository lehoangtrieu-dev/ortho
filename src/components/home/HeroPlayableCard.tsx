import {
  useState,
  useMemo,
  useRef,
  useCallback,
  useEffect,
  useId,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { motion, AnimatePresence, cubicBezier } from "framer-motion";
import { Volume2, Loader2 } from "lucide-react";
import type { CEFRLevel, DictionaryEntry } from "../../types";
import { pickRandomHeroBatch } from "../../hooks/useVocabCorpus";
import { DragAndDrop } from "../DragAndDrop";
import { ExampleList } from "../ExampleList";
import { TagGroup } from "../TagGroup";
import { Button } from "../Button";
import { triggerCorrectConfetti } from "../../lib/confetti";

type DemoMode = "drag" | "type";
type DemoStatus = "unanswered" | "correct" | "incorrect";

interface Props {
  entries: DictionaryEntry[];
  isLoading: boolean;
  activeLevels: CEFRLevel[];
  initialSeed: number;
}

const EASE_OUT = cubicBezier(0, 1, 0, 1);
const DEMO_BATCH_SIZE = 4;

export const HeroPlayableCard = ({
  entries,
  isLoading,
  activeLevels,
  initialSeed,
}: Props) => {
  const [batchSeed, setBatchSeed] = useState(initialSeed);
  const [mode, setMode] = useState<DemoMode>("drag");
  const [cardIndex, setCardIndex] = useState(0);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<DemoStatus>("unanswered");
  const [caretIndex, setCaretIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const batch = useMemo(
    () => pickRandomHeroBatch(entries, activeLevels, batchSeed, DEMO_BATCH_SIZE),
    [entries, activeLevels, batchSeed],
  );

  const currentCard = batch[cardIndex % Math.max(1, batch.length)];

  const stopAudio = useCallback(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const playAudio = useCallback((word: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-GB";
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const scrollCardIntoView = useCallback(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "start",
      });
    });
  }, []);

  const resetCard = (
    nextIndex = cardIndex,
    nextMode = mode,
    focusInput = false,
  ) => {
    stopAudio();
    setCardIndex(nextIndex);
    setMode(nextMode);
    setInput("");
    setStatus("unanswered");
    setCaretIndex(0);
    setAnnouncement("");
    if (focusInput && nextMode === "type") {
      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    }
  };

  const handleAction = () => {
    if (!currentCard) return;

    if (status === "unanswered") {
      const isCorrect =
        input.trim().toLowerCase() === currentCard.answer.trim().toLowerCase();
      setStatus(isCorrect ? "correct" : "incorrect");
      if (isCorrect) {
        triggerCorrectConfetti();
        setAnnouncement(
          `Correct: ${currentCard.entry.w}. ${currentCard.entry.defn}`,
        );
      } else {
        setAnnouncement(
          `Answer: ${currentCard.answer}. ${currentCard.entry.defn}`,
        );
      }
    } else {
      const isLastInBatch = cardIndex + 1 >= batch.length;
      if (isLastInBatch) {
        setBatchSeed((s) => s + 1);
        resetCard(0, mode, mode === "type");
      } else {
        resetCard(cardIndex + 1, mode, mode === "type");
      }
      scrollCardIntoView();
    }
  };

  const handleTypeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInput(val);
    setCaretIndex(e.target.selectionStart ?? val.length);
  };

  const handleTypeSelection = (
    e: KeyboardEvent<HTMLInputElement> | MouseEvent<HTMLInputElement>,
  ) => {
    const target = e.target as HTMLInputElement;
    setCaretIndex(target.selectionStart ?? 0);
  };

  const pillConfig =
    status === "incorrect"
      ? {
          label: "LAPSED",
          cls: "border-amber-500/30 bg-amber-50/50 text-amber-700",
        }
      : mode === "drag"
        ? {
            label: "NEW",
            cls: "border-dashed border-blue-950/30 bg-transparent text-blue-950/50",
          }
        : {
            label: "STREAK 2",
            cls: "border-blue-950/20 bg-blue-950/[0.03] text-blue-950/70",
          };

  const typeInputStyle = {
    unanswered:
      "text-blue-950 border-b-2 border-blue-950/30 focus-within:border-blue-950",
    correct: "text-emerald-800 border-b-2 border-emerald-500",
    incorrect: "text-rose-500/70",
  }[status];

  const [beforeText, afterText] = currentCard
    ? currentCard.sentence.split(/\[.*?\]/)
    : ["", ""];
  const answer = currentCard?.answer ?? "";
  const charCount =
    status === "incorrect"
      ? Math.max(input.length, 1)
      : input.length > 0
        ? Math.max(input.length, 5)
        : Math.max(answer[0]?.length ?? 1, 5);

  return (
    <div
      ref={cardRef}
      className="scroll-mt-6 w-full rounded-xl border border-blue-950/12 bg-white/75 backdrop-blur-xs shadow-lg shadow-blue-950/[0.03] overflow-hidden"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Minimal Top Bar matching Navbar's real progress + StatusPill */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-blue-950/8">
        <div
          className="inline-flex rounded-md border border-blue-950/15 p-0.5 bg-blue-950/[0.02]"
          role="group"
          aria-label="Practice mode"
        >
          <button
            type="button"
            aria-pressed={mode === "drag"}
            onClick={() => resetCard(cardIndex, "drag", false)}
            className={`min-h-7 px-3 py-1 rounded text-[10px] uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
              mode === "drag"
                ? "bg-blue-950 text-white"
                : "text-blue-950/60 hover:text-blue-950"
            }`}
          >
            Drag
          </button>
          <button
            type="button"
            aria-pressed={mode === "type"}
            onClick={() => resetCard(cardIndex, "type", true)}
            className={`min-h-7 px-3 py-1 rounded text-[10px] uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
              mode === "type"
                ? "bg-blue-950 text-white"
                : "text-blue-950/60 hover:text-blue-950"
            }`}
          >
            Type
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-14 h-1 bg-blue-950/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-950 rounded-full transition-[width]"
                style={{
                  width: `${((cardIndex + 1) / Math.max(1, batch.length || DEMO_BATCH_SIZE)) * 100}%`,
                }}
              />
            </div>
            <span className="text-[10px] tracking-widest text-blue-950/55">
              {cardIndex + 1}/{batch.length || DEMO_BATCH_SIZE}
            </span>
          </div>

          <span className="text-blue-950/20" aria-hidden="true">
            •
          </span>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-widest border ${pillConfig.cls}`}
          >
            {pillConfig.label}
          </span>
        </div>
      </div>

      {/* Real Quiz Card Surface */}
      {isLoading || !currentCard ? (
        <div className="px-5 sm:px-10 py-20 flex items-center justify-center">
          <Loader2
            size={32}
            aria-label="Loading words"
            className="text-blue-950/20 animate-spin"
          />
        </div>
      ) : (
        <motion.div
          key={`${currentCard.id}-${mode}-${status}`}
          animate={{
            x: status === "incorrect" ? [0, -10, 10, -6, 6, -2, 2, 0] : 0,
          }}
          transition={{ duration: 0.25 }}
          className="px-5 sm:px-10 py-10 sm:py-12 flex flex-col items-center"
        >
          <div className="w-full text-center text-xl sm:text-3xl text-blue-950">
            {mode === "drag" ? (
              <DragAndDrop
                key={`${currentCard.id}-drag`}
                sentence={currentCard.sentence}
                answer={answer}
                options={currentCard.dragOptions}
                status={status}
                input={input}
                setInput={setInput}
                onSubmit={handleAction}
              />
            ) : (
              <>
                <div className="w-full text-center leading-normal">
                  <label htmlFor={inputId} className="sr-only">
                    Type the missing word
                  </label>
                  <span className="wrap-break-word hyphens-auto">
                    {beforeText}
                  </span>

                  <span
                    className={`inline-block leading-tight mx-2 ${typeInputStyle}`}
                  >
                    <span className="relative inline">
                      {status === "unanswered" && (
                        <motion.span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1 bottom-1 left-0 w-0.5 bg-blue-950 rounded-full"
                          animate={{
                            x: `${caretIndex}ch`,
                            opacity: isFocused ? [1, 0, 1] : 0.3,
                          }}
                          transition={{
                            x: { type: "spring", stiffness: 700, damping: 35 },
                            opacity: {
                              duration: 1,
                              repeat: isFocused ? Infinity : 0,
                              ease: "easeInOut",
                            },
                          }}
                        />
                      )}
                      <input
                        id={inputId}
                        ref={inputRef}
                        type="text"
                        value={input}
                        onChange={handleTypeChange}
                        onKeyUp={handleTypeSelection}
                        onClick={handleTypeSelection}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAction();
                          }
                        }}
                        disabled={status !== "unanswered"}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={18}
                        placeholder={answer[0]}
                        style={{ width: `${charCount}ch` }}
                        className={`relative z-10 bg-transparent align-baseline outline-none caret-transparent h-lh placeholder:text-blue-950/30 ${
                          status === "incorrect" ? "line-through" : ""
                        }`}
                      />
                    </span>
                    {status === "incorrect" && (
                      <>
                        <span className="text-rose-500 mx-1" aria-hidden="true">
                          {" "}
                          →{" "}
                        </span>
                        <span className="text-blue-950 font-bold border-b-2 border-rose-500">
                          {answer}
                        </span>
                      </>
                    )}
                  </span>

                  <span className="wrap-break-word hyphens-auto">
                    {afterText}
                  </span>
                </div>

                {status === "unanswered" && (
                  <div className="w-full flex justify-center items-center gap-4 mt-4">
                    <TagGroup items={currentCard.entry.syn} />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Real Dictionary Reveal after submitting */}
          <AnimatePresence initial={false}>
            {status !== "unanswered" && (
              <motion.div
                key="reveal"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
                className="w-full"
              >
                <div className="my-8 sm:my-10 text-center">
                  <div className="h-px w-full bg-linear-to-r from-transparent via-blue-950/20 to-transparent mb-6" />

                  <div className="mb-4 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-2">
                    <span className="text-3xl sm:text-5xl font-black text-blue-950">
                      {currentCard.entry.w}
                    </span>
                    <span className="text-blue-950/40 text-2xl sm:text-4xl italic">
                      {currentCard.entry.pos}
                    </span>
                    <div className="flex items-center space-x-2 ml-3 text-blue-950/50">
                      <span className="text-sm sm:text-base tracking-widest">
                        {currentCard.entry.ipa}
                      </span>
                      <button
                        type="button"
                        onClick={() => playAudio(currentCard.entry.w)}
                        aria-label={`Listen to ${currentCard.entry.w}`}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                          isSpeaking
                            ? "bg-blue-950 text-white"
                            : "hover:bg-blue-950/10 hover:text-blue-950"
                        }`}
                      >
                        <Volume2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <p className="text-base sm:text-xl text-center text-blue-950/80 leading-relaxed font-medium max-w-3xl mx-auto">
                    {currentCard.entry.defn}
                  </p>

                  <div className="h-px w-full bg-linear-to-r from-transparent via-blue-950/20 to-transparent mt-6" />
                </div>

                <div className="flex justify-center w-full text-xl">
                  <div className="columns-1 sm:columns-2 gap-10 sm:gap-16 px-2 sm:px-6 w-full max-w-4xl text-left">
                    <ExampleList
                      title="Examples"
                      examples={currentCard.entry.ex}
                    />
                    <ExampleList
                      title="Pattern"
                      examples={[currentCard.entry.pat]}
                    />
                    <TagGroup
                      title="Collocations"
                      items={currentCard.entry.col}
                    />
                    <TagGroup title="Synonyms" items={currentCard.entry.syn} />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="w-full flex justify-center mt-2">
            <Button
              status={status}
              ready={
                status === "unanswered" &&
                mode === "drag" &&
                input.trim().length > 0
              }
              onClick={handleAction}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
};
