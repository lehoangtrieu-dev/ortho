import { useState } from "react";
import { motion, cubicBezier } from "framer-motion";
import { ArrowRight, ArrowUp } from "lucide-react";
import type { HomeSummary } from "../../hooks/useHomeSummary";
import { useVocabCorpus } from "../../hooks/useVocabCorpus";
import { HeroPlayableCard } from "./HeroPlayableCard";
import { StudyHubBar } from "./StudyHubBar";
import { EditorialNavyBand } from "./EditorialNavyBand";
import { TopicMatrixSection } from "./TopicMatrixSection";
import { SpeakingShowcaseSection } from "./SpeakingShowcaseSection";
import { SpellingShowcaseSection } from "./SpellingShowcaseSection";
import { WritingShowcaseSection } from "./WritingShowcaseSection";

interface Props {
  summary: HomeSummary;
  sessionCompletedCount: number;
  sessionTotalCount: number;
  onStartSession: () => void;
  onStartSpeaking: () => void;
  onStartSpelling: () => void;
  onStartWriting: () => void;
  onOpenSettings: () => void;
  onScrollTop: () => void;
}

const EASE_OUT = cubicBezier(0, 1, 0, 1);

export const HomePage = ({
  summary,
  sessionCompletedCount,
  sessionTotalCount,
  onStartSession,
  onStartSpeaking,
  onStartSpelling,
  onStartWriting,
  onOpenSettings,
  onScrollTop,
}: Props) => {
  const corpus = useVocabCorpus();
  const [visitSeed] = useState(() => Math.floor(Math.random() * 0x7fffffff));

  const hasInProgressSession =
    sessionCompletedCount > 0 && sessionCompletedCount < sessionTotalCount;

  const primaryCtaLabel = hasInProgressSession
    ? `Resume (${sessionCompletedCount}/${sessionTotalCount})`
    : summary.hasProgress && summary.dueTodayCount > 0
      ? `Review ${summary.dueTodayCount} Due`
      : "Start Today's Session";

  return (
    <div className="w-full flex flex-col min-h-full">
      <main id="main-content" className="flex-1 w-full">
        {/* Hero + Real Playable Card */}
        <section
          aria-labelledby="hero-heading"
          className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-10 sm:pt-16 pb-16 sm:pb-24"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10"
          >
            <div>
              <h1
                id="hero-heading"
                className="font-sans font-black text-5xl sm:text-7xl tracking-tight uppercase leading-[0.88] text-blue-950"
              >
                Learn words
                <br />
                in context<span className="text-blue-950/35">.</span>
              </h1>
              <p className="mt-4 text-xs sm:text-sm text-blue-950/70 max-w-md leading-relaxed">
                Drag or type words into real sentences. Review them right before
                you forget.
              </p>
            </div>

            <button
              type="button"
              onClick={onStartSession}
              className="w-fit min-h-11 px-6 py-3 rounded-md text-xs uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-all cursor-pointer inline-flex items-center gap-2.5 shadow-md shadow-blue-950/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
            className="mb-8"
          >
            <StudyHubBar
              summary={summary}
              totalWords={corpus.totalWords}
              sessionCompletedCount={sessionCompletedCount}
              sessionTotalCount={sessionTotalCount}
              onOpenSettings={onOpenSettings}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.14, ease: EASE_OUT }}
          >
            <HeroPlayableCard
              entries={corpus.entries}
              isLoading={corpus.isLoading}
              activeLevels={summary.activeLevels}
              initialSeed={visitSeed}
            />
          </motion.div>
        </section>

        {/* Deep Navy Contrast Section */}
        <EditorialNavyBand entries={corpus.entries} seed={visitSeed} />

        {/* Levels & Weekly Topics */}
        <TopicMatrixSection
          summary={summary}
          entries={corpus.entries}
          levelCounts={corpus.levelCounts}
          seed={visitSeed}
          onOpenSettings={onOpenSettings}
        />

        {/* Spelling Bee Showcase */}
        <SpellingShowcaseSection
          entries={corpus.entries}
          activeLevels={summary.activeLevels}
          seed={visitSeed}
          onStartSpelling={onStartSpelling}
        />

        {/* IELTS Speaking Showcase */}
        <SpeakingShowcaseSection onStartSpeaking={onStartSpeaking} />

        {/* IELTS Writing Showcase */}
        <WritingShowcaseSection onStartWriting={onStartWriting} />

        {/* Minimal Closing CTA */}
        <section
          aria-labelledby="closing-cta-heading"
          className="w-full bg-blue-950 text-zinc-50 scroll-reveal"
        >
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <h2
              id="closing-cta-heading"
              className="font-sans font-black text-3xl sm:text-5xl tracking-tight uppercase leading-[0.92] text-white"
            >
              Ready to practice<span className="text-blue-300/45">?</span>
            </h2>

            <div className="grid grid-cols-3 lg:flex lg:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
              <button
                type="button"
                onClick={onStartSession}
                className="col-span-3 lg:order-last w-full lg:w-fit min-h-11 px-6 py-3 rounded-md text-xs uppercase tracking-widest bg-white text-blue-950 font-bold hover:bg-blue-50 transition-all cursor-pointer inline-flex items-center justify-center gap-2.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-200"
              >
                <span className="lg:hidden">Start Vocab Session</span>
                <span className="hidden lg:inline">Vocab</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartSpelling}
                className="w-full lg:w-fit min-h-11 px-4 sm:px-5 py-3 rounded-md text-xs uppercase tracking-widest border border-blue-300/30 text-white hover:bg-white/10 transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-200"
              >
                <span>Spell</span>
              </button>

              <button
                type="button"
                onClick={onStartSpeaking}
                className="w-full lg:w-fit min-h-11 px-4 sm:px-5 py-3 rounded-md text-xs uppercase tracking-widest border border-blue-300/30 text-white hover:bg-white/10 transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-200"
              >
                <span>Speak</span>
              </button>

              <button
                type="button"
                onClick={onStartWriting}
                className="w-full lg:w-fit min-h-11 px-4 sm:px-5 py-3 rounded-md text-xs uppercase tracking-widest border border-blue-300/30 text-white hover:bg-white/10 transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-200"
              >
                <span>Write</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full bg-blue-950 text-blue-200/60 border-t border-blue-300/15">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between text-xs">
          <span className="font-bold text-white lowercase tracking-tighter text-sm">
            ortho<span className="text-blue-300/50">.</span>
          </span>

          <button
            type="button"
            onClick={onScrollTop}
            className="min-h-8 px-2.5 py-1 rounded text-[10px] uppercase tracking-widest text-blue-200/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-200"
          >
            <span>Top</span>
            <ArrowUp size={12} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
};
