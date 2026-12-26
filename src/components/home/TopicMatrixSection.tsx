import { useState, useMemo } from "react";
import { motion, AnimatePresence, cubicBezier } from "framer-motion";
import { Volume2, SlidersHorizontal } from "lucide-react";
import {
  TOPIC_CODES,
  TOPIC_MAPPING,
  type CEFRLevel,
  type DictionaryEntry,
  type TopicCode,
} from "../../types";
import type { HomeSummary } from "../../hooks/useHomeSummary";
import { buildTopicSamples } from "../../hooks/useVocabCorpus";

interface Props {
  summary: HomeSummary;
  entries: DictionaryEntry[];
  levelCounts: Record<CEFRLevel, number>;
  seed: number;
  onOpenSettings: () => void;
}

const LEVELS: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1"];
const EASE_OUT = cubicBezier(0, 1, 0, 1);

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

export const TopicMatrixSection = ({
  summary,
  entries,
  levelCounts,
  seed,
  onOpenSettings,
}: Props) => {
  const [selectedTopic, setSelectedTopic] = useState<TopicCode>(
    summary.currentTopic,
  );

  const topicSamples = useMemo(
    () => buildTopicSamples(entries, TOPIC_CODES, seed),
    [entries, seed],
  );

  const sample = topicSamples[selectedTopic];

  const speakWord = (word: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-GB";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section
      aria-labelledby="topics-heading"
      className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-24 scroll-reveal"
    >
      {/* Simple Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <h2
            id="topics-heading"
            className="font-sans font-black text-3xl sm:text-5xl tracking-tight uppercase leading-[0.92] text-blue-950"
          >
            A1 to C1. {TOPIC_CODES.length} topics
            <span className="text-blue-950/35">.</span>
          </h2>
          <p className="mt-3 text-xs sm:text-sm text-blue-950/65">
            A new topic rotates in every week. Pick your levels or add custom
            words anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="min-h-9 px-3.5 py-2 rounded-md text-[11px] uppercase tracking-widest border border-blue-950/20 text-blue-950/75 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>

      {/* Compact CEFR Row */}
      <div className="grid grid-cols-5 gap-2 sm:gap-3 mb-8">
        {LEVELS.map((level) => {
          const isActive = summary.activeLevels.includes(level);
          const total = levelCounts[level];
          const stats = summary.levelStats[level];

          return (
            <div
              key={level}
              className={`rounded-lg border px-3 py-3 sm:px-4 sm:py-3.5 transition-colors ${
                isActive
                  ? "border-blue-950/15 bg-white/75"
                  : "border-dashed border-blue-950/15 bg-transparent opacity-55"
              }`}
            >
              <div className="text-base sm:text-lg font-black text-blue-950">
                {level}
              </div>
              <div className="text-[11px] text-blue-950/55 mt-0.5">
                {total > 0
                  ? summary.hasProgress
                    ? `${stats.studied}/${total}`
                    : `${total}`
                  : "—"}
              </div>
            </div>
          );
        })}
      </div>

      {/* Topic Pills */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2"
        role="group"
        aria-label="Weekly topics"
      >
        {TOPIC_CODES.map((code) => {
          const isSelected = code === selectedTopic;
          const isThisWeek = code === summary.currentTopic;

          return (
            <button
              key={code}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedTopic(code)}
              className={`min-h-12 text-left rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                isSelected
                  ? "border-blue-950 bg-blue-950 text-white"
                  : "border-blue-950/12 bg-white/65 text-blue-950 hover:border-blue-950/35 hover:bg-white"
              }`}
            >
              <span className="text-xs font-medium leading-snug">
                {TOPIC_MAPPING[code]}
              </span>
              {isThisWeek && (
                <span
                  title="This week's topic"
                  className={`shrink-0 size-2 rounded-full ${
                    isSelected ? "bg-emerald-300" : "bg-emerald-500"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Live Sample Word Card */}
      {sample && (
        <div className="mt-4 rounded-xl border border-blue-950/12 bg-white/75 p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${selectedTopic}-${sample.level}-${sample.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              className="flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-2 max-w-md">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl font-black text-blue-950">
                    {sample.w}
                  </span>
                  <span className="text-base italic text-blue-950/40">
                    {sample.pos}
                  </span>
                  <span className="text-xs text-blue-950/50 tracking-widest">
                    {sample.ipa}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakWord(sample.w)}
                    aria-label={`Listen to ${sample.w}`}
                    className="p-1.5 rounded-md text-blue-950/60 hover:text-blue-950 hover:bg-blue-950/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
                  >
                    <Volume2 size={14} aria-hidden="true" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-blue-950/75 leading-relaxed">
                  {sample.defn}
                </p>
              </div>

              <div className="space-y-3 md:max-w-md md:border-l md:border-blue-950/10 md:pl-6">
                <p className="text-xs sm:text-sm text-blue-950/85 border-l-2 border-blue-950/25 pl-3 leading-relaxed">
                  {renderBracketed(sample.ex[0])}
                </p>
                {sample.col?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {sample.col.slice(0, 3).map((c) => (
                      <span
                        key={c}
                        className="text-xs border border-blue-950/20 rounded-full px-2.5 py-0.5 text-blue-950/75"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
