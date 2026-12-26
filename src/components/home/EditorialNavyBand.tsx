import { useState, useMemo } from "react";
import { motion, AnimatePresence, cubicBezier } from "framer-motion";
import { GripVertical, RotateCcw, Volume2 } from "lucide-react";
import type { DictionaryEntry } from "../../types";
import { pickShowcaseData } from "../../hooks/useVocabCorpus";

type StepId = "modes" | "details" | "timing";

interface Props {
  entries: DictionaryEntry[];
  seed: number;
}

const EASE_OUT = cubicBezier(0, 1, 0, 1);

const STEPS: {
  id: StepId;
  num: string;
  title: string;
  copy: string;
}[] = [
  {
    id: "modes",
    num: "01",
    title: "Drag, then type",
    copy: "New words start with drag-and-drop. Reviews ask you to type.",
  },
  {
    id: "details",
    num: "02",
    title: "Full word details",
    copy: "Every answer shows pronunciation, examples, patterns, and word pairs.",
  },
  {
    id: "timing",
    num: "03",
    title: "Timed reviews",
    copy: "Words you know come back later. Missed words come back today.",
  },
];

function renderBracketed(text: string) {
  return text.split(/(\[.*?\])/g).map((part, idx) =>
    part.startsWith("[") && part.endsWith("]") ? (
      <strong className="font-black text-blue-950" key={idx}>
        {part.slice(1, -1)}
      </strong>
    ) : (
      part
    ),
  );
}

export const EditorialNavyBand = ({ entries, seed }: Props) => {
  const [activeStep, setActiveStep] = useState<StepId>("modes");
  const [showMissed, setShowMissed] = useState(false);

  const showcase = useMemo(
    () => pickShowcaseData(entries, seed),
    [entries, seed],
  );

  const [beforeText, afterText] = showcase
    ? showcase.dragSentence.split(/\[.*?\]/)
    : ["", ""];

  const speakWord = (word: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-GB";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="w-full bg-blue-950 text-zinc-50 scroll-reveal"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <h2
          id="how-it-works-heading"
          className="font-sans font-black text-4xl sm:text-6xl tracking-tight uppercase leading-[0.9] text-white mb-12"
        >
          How it works<span className="text-blue-300/45">.</span>
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* 3 Clean Plain-English Steps */}
          <div
            className="lg:col-span-5 flex flex-col divide-y divide-blue-300/15 border-y border-blue-300/15"
            role="group"
            aria-label="How Ortho works"
          >
            {STEPS.map((step) => {
              const isActive = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveStep(step.id)}
                  className={`w-full text-left py-5 px-3 sm:px-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-200 ${
                    isActive
                      ? "bg-white/[0.06] text-white"
                      : "text-blue-200/60 hover:text-white hover:bg-white/[0.025]"
                  }`}
                >
                  <div className="flex items-baseline gap-3">
                    <span
                      className={`text-[11px] tracking-widest ${
                        isActive ? "text-emerald-300" : "text-blue-300/40"
                      }`}
                    >
                      {step.num}
                    </span>
                    <span className="text-sm sm:text-base font-bold">
                      {step.title}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 pl-7 text-xs leading-relaxed ${
                      isActive ? "text-blue-100/80" : "text-blue-200/45"
                    }`}
                  >
                    {step.copy}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Visual — Live Entries from Dataset */}
          <div className="lg:col-span-7 rounded-xl border border-blue-300/15 bg-white/[0.04] p-5 sm:p-7 min-h-[270px] flex flex-col justify-center">
            <AnimatePresence mode="wait">
              {activeStep === "modes" && showcase && (
                <motion.div
                  key="modes"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="space-y-4"
                >
                  {/* Matches real DragAndDrop UI */}
                  <div className="rounded-lg border border-blue-300/15 bg-white text-blue-950 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                        First time
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-widest border border-dashed border-blue-950/30 text-blue-950/50">
                        NEW
                      </span>
                    </div>

                    <p className="text-sm sm:text-base text-center leading-relaxed">
                      {beforeText}
                      <span className="inline-flex items-center justify-center min-w-[6ch] px-2.5 py-0.5 mx-1 rounded-md border-2 border-dashed border-blue-950/30 bg-blue-950/[0.02] text-blue-950/30">
                        ···
                      </span>
                      {afterText}
                    </p>

                    <div className="flex flex-wrap justify-center gap-2">
                      {showcase.dragChips.map((word) => (
                        <span
                          key={word}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md border border-blue-950/20 bg-white text-xs font-medium text-blue-950 shadow-2xs"
                        >
                          <GripVertical
                            size={12}
                            aria-hidden="true"
                            className="text-blue-950/30"
                          />
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Matches real FillInTheBlank UI */}
                  <div className="rounded-lg border border-blue-300/15 bg-blue-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs sm:text-sm text-blue-50">
                      Next review:{" "}
                      <span className="border-b-2 border-white px-1 font-bold text-white">
                        {showcase.dragAnswer}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-widest border border-blue-300/30 bg-blue-300/10 text-blue-100">
                      STREAK 1
                    </span>
                  </div>
                </motion.div>
              )}

              {activeStep === "details" && showcase && (
                <motion.div
                  key="details"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="rounded-lg border border-blue-300/15 bg-white text-blue-950 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-2xl font-black text-blue-950">
                      {showcase.detailsEntry.w}
                    </span>
                    <span className="text-base italic text-blue-950/40">
                      {showcase.detailsEntry.pos}
                    </span>
                    <span className="text-xs text-blue-950/50 tracking-widest">
                      {showcase.detailsEntry.ipa}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakWord(showcase.detailsEntry.w)}
                      aria-label={`Listen to ${showcase.detailsEntry.w}`}
                      className="p-1.5 rounded-md hover:bg-blue-950/10 text-blue-950/60 hover:text-blue-950 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
                    >
                      <Volume2 size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-blue-950/80 leading-relaxed">
                    {showcase.detailsEntry.defn}
                  </p>

                  <div className="h-px w-full bg-blue-950/10" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {showcase.detailsEntry.pat && (
                      <div>
                        <div className="font-bold text-blue-950/60 mb-1.5">
                          Pattern
                        </div>
                        <p className="border-l-2 border-blue-950/25 pl-2.5 text-blue-950/85">
                          {renderBracketed(showcase.detailsEntry.pat)}
                        </p>
                      </div>
                    )}
                    {showcase.detailsEntry.col?.length > 0 && (
                      <div>
                        <div className="font-bold text-blue-950/60 mb-1.5">
                          Collocations
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {showcase.detailsEntry.col.slice(0, 2).map((col) => (
                            <span
                              key={col}
                              className="px-2.5 py-0.5 rounded-full border border-blue-950/25 text-[11px]"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {activeStep === "timing" && (
                <motion.div
                  key="timing"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="space-y-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-blue-200/75">
                      {showMissed
                        ? "Missed words reset to 1 day and return today."
                        : "Each right answer spaces out the next review."}
                    </span>
                    <button
                      type="button"
                      aria-pressed={showMissed}
                      onClick={() => setShowMissed((v) => !v)}
                      className={`shrink-0 min-h-8 px-3 py-1 rounded-md text-[10px] uppercase tracking-widest border transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-200 ${
                        showMissed
                          ? "border-amber-300/60 bg-amber-400/15 text-amber-200"
                          : "border-blue-300/25 text-blue-100 hover:border-blue-200/60"
                      }`}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>{showMissed ? "Reset" : "Miss a word"}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {[
                      { wait: "1 day", badge: "STREAK 1", tone: "default" },
                      { wait: "6 days", badge: "STREAK 2", tone: "default" },
                      showMissed
                        ? { wait: "Today", badge: "LAPSED", tone: "lapsed" }
                        : { wait: "15 days", badge: "STREAK 3", tone: "default" },
                      showMissed
                        ? { wait: "1 day", badge: "RETRY", tone: "default" }
                        : { wait: "30+ d", badge: "MASTERED", tone: "mastered" },
                    ].map((item, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border p-3 sm:p-4 flex flex-col justify-between gap-3 ${
                          item.tone === "lapsed"
                            ? "border-amber-400/60 bg-amber-400/15"
                            : item.tone === "mastered"
                              ? "border-emerald-300/50 bg-emerald-400/10"
                              : "border-blue-300/20 bg-blue-950/50"
                        }`}
                      >
                        <div className="text-lg sm:text-xl font-black text-white">
                          {item.wait}
                        </div>
                        <span
                          className={`text-[9px] uppercase tracking-widest font-bold ${
                            item.tone === "lapsed"
                              ? "text-amber-200"
                              : item.tone === "mastered"
                                ? "text-emerald-300"
                                : "text-blue-200/70"
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};
