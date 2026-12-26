import { useState, useEffect, useRef, useCallback } from "react";
import { motion, cubicBezier, MotionConfig } from "framer-motion";
import { useQuizSession } from "./hooks/useQuizSession";
import {
  useHomeSummary,
  hasSavedProgressSync,
} from "./hooks/useHomeSummary";
import { SessionBumper } from "./components/SessionBumper";
import { Navbar, type AppView } from "./components/Navbar";
import { HomePage } from "./components/home/HomePage";
import { CompletionScreen } from "./components/CompletionScreen";
import { FillInTheBlank } from "./components/FillInTheBlank";
import { DragAndDrop } from "./components/DragAndDrop";
import { WordHeader } from "./components/WordHeader";
import { ExampleList } from "./components/ExampleList";
import { TagGroup } from "./components/TagGroup";
import { Button } from "./components/Button";
import { Settings } from "./components/Settings";
import { Loader2 } from "lucide-react";
import { TOPIC_MAPPING } from "./types";

export const App = () => {
  const {
    isLoading,
    isComplete,
    currentWord,
    currentTopic,
    vocab,
    levels,
    sentence,
    answer,
    round,
    quizMode,
    dragOptions,
    status,
    completedIds,
    cardProgress,
    input,
    setInput,
    handleAction,
    restartSession,
    refreshSession,
  } = useQuizSession();

  const [view, setView] = useState<AppView>(() =>
    hasSavedProgressSync() ? "study" : "home",
  );
  const [activeBumperId, setActiveBumperId] = useState<number | null>(() =>
    hasSavedProgressSync() ? 1 : null,
  );
  const [hasLaunchedStudy, setHasLaunchedStudy] = useState<boolean>(() =>
    hasSavedProgressSync(),
  );
  const [summarySyncKey, setSummarySyncKey] = useState(0);

  const homeScrollRef = useRef<HTMLDivElement>(null);
  const homeSummary = useHomeSummary(summarySyncKey);

  const isSettings = view === "settings";
  const isLearning = Boolean(
    view === "study" && currentWord && !isLoading && !isComplete,
  );

  // Sync SPA document title per view
  useEffect(() => {
    if (view === "home") {
      document.title = "ortho.";
    } else if (view === "settings") {
      document.title = "Settings · ortho.";
    } else {
      document.title = "Study · ortho.";
    }
  }, [view]);

  const setIsSettings: React.Dispatch<React.SetStateAction<boolean>> =
    useCallback((action) => {
      setView((prevView) => {
        const nextBool =
          typeof action === "function" ? action(prevView === "settings") : action;
        return nextBool ? "settings" : "study";
      });
    }, []);

  const handleGoHome = useCallback(() => {
    if (view === "home") {
      homeScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setActiveBumperId(null);
    setSummarySyncKey((k) => k + 1);
    setView("home");
  }, [view]);

  const handleStartStudy = useCallback(() => {
    // Play the iconic SessionBumper on first session launch; snap right back when resuming mid-session
    if (!hasLaunchedStudy || completedIds.length === 0) {
      setHasLaunchedStudy(true);
      setActiveBumperId((id) => (id ?? 0) + 1);
    }
    setView("study");
  }, [hasLaunchedStudy, completedIds.length]);

  const handleOpenSettings = useCallback(() => {
    setActiveBumperId(null);
    setView("settings");
  }, []);

  const handleScrollHomeTop = useCallback(() => {
    homeScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col h-dvh overflow-hidden">
        {activeBumperId !== null && view === "study" && (
          <SessionBumper
            key={activeBumperId}
            topicTitle={TOPIC_MAPPING[currentTopic]}
            levels={levels}
            onDone={() => setActiveBumperId(null)}
          />
        )}

        <Navbar
          view={view}
          completedIds={completedIds}
          totalVocab={vocab?.length || 1}
          cardProgress={cardProgress}
          isSettings={isSettings}
          isLearning={isLearning}
          setIsSettings={setIsSettings}
          onGoHome={handleGoHome}
          onStartStudy={handleStartStudy}
          dueTodayCount={homeSummary.dueTodayCount}
        />

        {view === "home" ? (
          <div
            ref={homeScrollRef}
            className="flex-1 overflow-y-auto overflow-x-hidden scroll-smooth w-full"
          >
            <HomePage
              summary={homeSummary}
              sessionCompletedCount={completedIds.length}
              sessionTotalCount={vocab?.length || 0}
              onStartSession={handleStartStudy}
              onOpenSettings={handleOpenSettings}
              onScrollTop={handleScrollHomeTop}
            />
          </div>
        ) : (
          <motion.main
            className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col px-4 md:px-20 py-8 box-border w-full"
            key={`${view}${isLoading}${status}`}
            initial={{ opacity: 0, y: 100, x: 0 }}
            animate={{
              opacity: 1,
              y: 0,
              x:
                status === "incorrect" && isLearning
                  ? [0, -10, 10, -6, 6, -2, 2, 0]
                  : 0,
            }}
            transition={{
              default: { duration: 1, ease: cubicBezier(0, 1, 0, 1) },
              x: { duration: 0.25 },
            }}
          >
            <div className="my-auto w-full flex flex-col items-center text-xl sm:text-3xl">
              {isSettings ? (
                <Settings
                  onClose={() => {
                    setSummarySyncKey((k) => k + 1);
                    setView("study");
                    refreshSession();
                  }}
                />
              ) : isLoading ? (
                <Loader2 size={64} className="text-blue-950/20 animate-spin" />
              ) : !currentWord || isComplete ? (
                <CompletionScreen onRestart={restartSession} />
              ) : (
                <>
                  <div className="w-full text-center px-2">
                    {quizMode === "drag" ? (
                      <DragAndDrop
                        key={`${currentWord.level}-${currentWord.id}-${round}`}
                        sentence={sentence}
                        answer={answer}
                        options={dragOptions}
                        status={status}
                        input={input}
                        setInput={setInput}
                        onSubmit={handleAction}
                      />
                    ) : (
                      <>
                        <FillInTheBlank
                          key={status}
                          sentence={sentence}
                          answer={answer}
                          status={status}
                          input={input}
                          setInput={setInput}
                          onSubmit={handleAction}
                        />
                        {status === "unanswered" && (
                          <div className="w-full flex justify-center items-center gap-4 mt-2">
                            <TagGroup items={currentWord.syn} />
                          </div>
                        )}
                      </>
                    )}
                    {status !== "unanswered" && (
                      <WordHeader
                        word={currentWord.w}
                        ipa={currentWord.ipa}
                        pos={currentWord.pos}
                        definition={currentWord.defn}
                      />
                    )}
                  </div>
                  {status !== "unanswered" && (
                    <div className="flex justify-center w-full">
                      <div className="columns-1 sm:columns-2 gap-10 sm:gap-20 px-4 sm:px-10 w-full max-w-5xl text-left">
                        <ExampleList title="Examples" examples={currentWord.ex} />
                        <ExampleList
                          title="Pattern"
                          examples={[currentWord.pat]}
                        />
                        <TagGroup
                          title="Collocations"
                          items={currentWord.col}
                        />
                        <TagGroup title="Synonyms" items={currentWord.syn} />
                      </div>
                    </div>
                  )}
                  <Button
                    status={status}
                    ready={
                      status === "unanswered" &&
                      quizMode === "drag" &&
                      input.trim().length > 0
                    }
                    onClick={handleAction}
                  />
                </>
              )}
            </div>
          </motion.main>
        )}
      </div>
    </MotionConfig>
  );
};
