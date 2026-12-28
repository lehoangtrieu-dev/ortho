import { useState, useEffect, useRef, useCallback } from "react";
import { motion, cubicBezier, MotionConfig } from "framer-motion";
import { useQuizSession } from "./hooks/useQuizSession";
import { useSpeakingSession } from "./hooks/useSpeakingSession";
import { useSpellSession } from "./hooks/useSpellSession";
import { useWritingSession } from "./hooks/useWritingSession";
import {
  useHomeSummary,
  hasSavedProgressSync,
} from "./hooks/useHomeSummary";
import {
  getSpeakingSettings,
  removeCustomWordFromSettings,
} from "./lib/settings";
import { useAuth } from "./lib/auth";
import {
  isSupertonicVoice,
  parseSupertonicVoiceId,
  prefetchSupertonic,
  warmupSupertonicIfSelected,
} from "./lib/supertonic";
import { SessionBumper } from "./components/SessionBumper";
import { Navbar, type AppView } from "./components/Navbar";
import { HomePage } from "./components/home/HomePage";
import { CompletionScreen } from "./components/CompletionScreen";
import { FillInTheBlank } from "./components/FillInTheBlank";
import { DragAndDrop } from "./components/DragAndDrop";
import { SpeakingMode } from "./components/SpeakingMode";
import { SpellMode } from "./components/SpellMode";
import { WritingMode } from "./components/WritingMode";
import { WordHeader } from "./components/WordHeader";
import { ExampleList } from "./components/ExampleList";
import { TagGroup } from "./components/TagGroup";
import { Button } from "./components/Button";
import { Settings } from "./components/Settings";
import { LearnedWords } from "./components/LearnedWords";
import { Loader2 } from "lucide-react";
import { TOPIC_MAPPING, type AppMode, type CEFRLevel } from "./types";

const MODE_STORAGE_KEY = "ortho_app_mode";

function getInitialMode(): AppMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === "speaking" || saved === "spell" || saved === "write") {
      return saved;
    }
    return "vocab";
  } catch {
    return "vocab";
  }
}

export const App = () => {
  const { user } = useAuth();
  const userId = user?.uid;

  const [mode, setMode] = useState<AppMode>(getInitialMode);
  const [view, setView] = useState<AppView>(() =>
    hasSavedProgressSync() ? "study" : "home",
  );
  const [activeBumperId, setActiveBumperId] = useState<number | null>(() =>
    hasSavedProgressSync() && getInitialMode() === "vocab" ? 1 : null,
  );
  const [hasLaunchedStudy, setHasLaunchedStudy] = useState<boolean>(() =>
    hasSavedProgressSync(),
  );
  const [summarySyncKey, setSummarySyncKey] = useState(0);

  const homeScrollRef = useRef<HTMLDivElement>(null);
  const wordsDirtyRef = useRef(false);
  const homeSummary = useHomeSummary(summarySyncKey);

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
    allCardProgress,
    removeCardProgressEntry,
    input,
    setInput,
    handleAction,
    restartSession,
    refreshSession,
  } = useQuizSession();

  const speakingSession = useSpeakingSession();
  const { backToSetup } = speakingSession;

  const spellSession = useSpellSession(view === "study" && mode === "spell");
  const { resetSession: resetSpellSession, refreshLevels: refreshSpellLevels } =
    spellSession;

  const writingSession = useWritingSession();
  const {
    phase: writingPhase,
    wordCount: writingWordCount,
    backToSetup: backWritingToSetup,
  } = writingSession;

  const isSpeakingActive =
    speakingSession.phase !== "setup" && speakingSession.phase !== "review";
  const isSpellActive = spellSession.phase !== "gameover";
  const isWritingActive = writingPhase === "writing";

  const isSettings = view === "settings";
  const isWords = view === "words";
  const isLearning =
    view === "study" &&
    mode === "vocab" &&
    Boolean(currentWord) &&
    !isLoading &&
    !isComplete;

  // Sync SPA document title per view
  useEffect(() => {
    if (view === "home") {
      document.title = "ortho.";
    } else if (view === "settings") {
      document.title = "Settings · ortho.";
    } else if (view === "words") {
      document.title = "Words · ortho.";
    } else if (mode === "speaking") {
      document.title = "Speaking · ortho.";
    } else if (mode === "spell") {
      document.title = "Spelling · ortho.";
    } else if (mode === "write") {
      document.title = "Writing · ortho.";
    } else {
      document.title = "Study · ortho.";
    }
  }, [view, mode]);

  // Warm up Supertonic from browser Cache API on launch if already selected
  useEffect(() => {
    warmupSupertonicIfSelected(getSpeakingSettings().voiceURI);
  }, []);

  // Prefetch current vocab word's Supertonic audio while the user is answering so reveal playback is instant
  useEffect(() => {
    if (!isLearning || status !== "unanswered" || !currentWord) return;
    const { voiceURI, speechRate } = getSpeakingSettings();
    if (!isSupertonicVoice(voiceURI)) return;
    void prefetchSupertonic(currentWord.w, {
      voice: parseSupertonicVoiceId(voiceURI),
      speed: speechRate,
    });
  }, [isLearning, status, currentWord]);

  const persistMode = (nextMode: AppMode) => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage failure
    }
  };

  const syncIfWordsDirty = useCallback(() => {
    if (!wordsDirtyRef.current) return;
    wordsDirtyRef.current = false;
    setSummarySyncKey((k) => k + 1);
    refreshSession();
  }, [refreshSession]);

  const setIsSettings: React.Dispatch<React.SetStateAction<boolean>> =
    useCallback(
      (action) => {
        syncIfWordsDirty();
        setView((prevView) => {
          const nextBool =
            typeof action === "function"
              ? action(prevView === "settings")
              : action;
          if (nextBool) {
            setActiveBumperId(null);
            if (mode === "speaking" && isSpeakingActive) backToSetup();
            if (mode === "spell") resetSpellSession();
            return "settings";
          }
          return "study";
        });
      },
      [mode, isSpeakingActive, backToSetup, resetSpellSession, syncIfWordsDirty],
    );

  const handleGoHome = useCallback(() => {
    if (view === "home") {
      homeScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    syncIfWordsDirty();
    if (mode === "speaking") {
      backToSetup();
    }
    if (mode === "spell") {
      resetSpellSession();
    }
    setActiveBumperId(null);
    setSummarySyncKey((k) => k + 1);
    setView("home");
  }, [view, mode, backToSetup, resetSpellSession, syncIfWordsDirty]);

  const handleStartStudy = useCallback(() => {
    syncIfWordsDirty();
    if (mode === "speaking") {
      backToSetup();
    }
    if (mode === "spell") {
      resetSpellSession();
    }
    setMode("vocab");
    persistMode("vocab");
    if (!hasLaunchedStudy || completedIds.length === 0) {
      setHasLaunchedStudy(true);
      setActiveBumperId((id) => (id ?? 0) + 1);
    }
    setView("study");
  }, [
    mode,
    backToSetup,
    resetSpellSession,
    hasLaunchedStudy,
    completedIds.length,
    syncIfWordsDirty,
  ]);

  const handleModeChange = useCallback(
    (nextMode: AppMode) => {
      syncIfWordsDirty();
      if (mode === "speaking") {
        backToSetup();
      }
      if (mode === "spell") {
        resetSpellSession();
      }
      if (
        nextMode === "write" &&
        mode === "write" &&
        view === "study" &&
        writingPhase !== "setup"
      ) {
        if (
          writingPhase === "writing" &&
          writingWordCount > 0 &&
          !window.confirm("Leave your current essay and return to Write setup?")
        ) {
          return;
        }
        backWritingToSetup();
      }
      setMode(nextMode);
      persistMode(nextMode);

      if (nextMode === "vocab" && (view !== "study" || mode !== "vocab")) {
        if (!hasLaunchedStudy || completedIds.length === 0) {
          setHasLaunchedStudy(true);
          setActiveBumperId((id) => (id ?? 0) + 1);
        }
      } else if (nextMode !== "vocab") {
        setActiveBumperId(null);
      }

      if (nextMode === "spell") {
        refreshSpellLevels();
      }

      setView("study");
    },
    [
      mode,
      view,
      backToSetup,
      resetSpellSession,
      writingPhase,
      writingWordCount,
      backWritingToSetup,
      refreshSpellLevels,
      hasLaunchedStudy,
      completedIds.length,
      syncIfWordsDirty,
    ],
  );

  const handleOpenSettings = useCallback(() => {
    syncIfWordsDirty();
    setActiveBumperId(null);
    if (mode === "speaking" && isSpeakingActive) {
      backToSetup();
    }
    if (mode === "spell") {
      resetSpellSession();
    }
    setView("settings");
  }, [mode, isSpeakingActive, backToSetup, resetSpellSession, syncIfWordsDirty]);

  const handleOpenWords = useCallback(() => {
    setActiveBumperId(null);
    if (mode === "speaking" && isSpeakingActive) {
      backToSetup();
    }
    if (mode === "spell") {
      resetSpellSession();
    }
    setView("words");
  }, [mode, isSpeakingActive, backToSetup, resetSpellSession]);

  const handleCloseWords = useCallback(() => {
    syncIfWordsDirty();
    setView("study");
  }, [syncIfWordsDirty]);

  const handleRemoveLearnedWord = useCallback(
    async (
      level: CEFRLevel,
      wordId: number,
      wordText: string,
      isCustom: boolean,
    ) => {
      removeCardProgressEntry(level, wordId);
      if (isCustom) {
        await removeCustomWordFromSettings(wordText, userId);
      }
      wordsDirtyRef.current = true;
    },
    [removeCardProgressEntry, userId],
  );

  const handleScrollHomeTop = useCallback(() => {
    homeScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const speakingProgress =
    isSpeakingActive &&
    speakingSession.part !== 2 &&
    speakingSession.prompts.length > 0
      ? `${speakingSession.currentPromptIndex + 1} / ${speakingSession.prompts.length}`
      : undefined;

  const speakingTopic = isSpeakingActive
    ? speakingSession.currentPrompt?.topicLabel
    : undefined;

  const speakingStage = isSpeakingActive ? "active" : speakingSession.phase;

  const spellStage =
    spellSession.phase === "gameover" ? "gameover" : "active";

  const animationKey =
    view === "words" || view === "settings"
      ? `view-${view}`
      : mode === "speaking"
        ? `speaking-${view}-${speakingStage}`
        : mode === "spell"
          ? `spell-${view}-${spellStage}`
          : mode === "write"
            ? `write-${view}-${writingPhase}`
            : `vocab-${view}-${isLoading}-${status}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col h-dvh overflow-hidden">
        {activeBumperId !== null && view === "study" && mode === "vocab" && (
          <SessionBumper
            key={activeBumperId}
            topicTitle={TOPIC_MAPPING[currentTopic]}
            levels={levels}
            onDone={() => setActiveBumperId(null)}
          />
        )}

        <Navbar
          view={view}
          mode={mode}
          onModeChange={handleModeChange}
          onGoHome={handleGoHome}
          onStartStudy={handleStartStudy}
          dueTodayCount={homeSummary.dueTodayCount}
          speakingPart={speakingSession.part}
          speakingIsFullMock={speakingSession.isFullMock}
          speakingProgress={speakingProgress}
          speakingTopic={speakingTopic}
          spellScore={spellSession.score}
          spellBest={spellSession.best}
          spellLivesLeft={spellSession.livesLeft}
          spellActive={isSpellActive}
          writingTask={writingSession.activePrompt?.task ?? writingSession.task}
          writingActive={isWritingActive}
          writingWordCount={writingSession.wordCount}
          writingMinWords={writingSession.minWords}
          writingTimerEnabled={writingSession.timerEnabled}
          writingTimerPaused={writingSession.timerPaused}
          writingSecondsLeft={writingSession.secondsLeft}
          writingElapsedSeconds={writingSession.elapsedSeconds}
          onToggleWritingPause={writingSession.toggleTimerPaused}
          completedIds={completedIds}
          totalVocab={vocab?.length || 1}
          cardProgress={cardProgress}
          isSettings={isSettings}
          isWords={isWords}
          isLearning={isLearning}
          setIsSettings={setIsSettings}
          onOpenWords={handleOpenWords}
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
              onStartSpeaking={() => handleModeChange("speaking")}
              onStartSpelling={() => handleModeChange("spell")}
              onStartWriting={() => handleModeChange("write")}
              onOpenSettings={handleOpenSettings}
              onScrollTop={handleScrollHomeTop}
            />
          </div>
        ) : (
          <motion.main
            className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col px-4 md:px-20 py-8 box-border w-full"
            key={animationKey}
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
            <div
              className={
                isWords ||
                (view === "study" &&
                  mode === "write" &&
                  (writingPhase === "writing" || writingPhase === "review"))
                  ? "w-full flex flex-col items-center"
                  : "my-auto w-full flex flex-col items-center text-xl sm:text-3xl"
              }
            >
              {isSettings ? (
                <Settings
                  initialTab={
                    mode === "speaking" || mode === "write"
                      ? "speaking"
                      : "vocab"
                  }
                  onClose={() => {
                    setSummarySyncKey((k) => k + 1);
                    setView("study");
                    if (mode === "vocab") {
                      refreshSession();
                    } else if (mode === "spell") {
                      refreshSpellLevels();
                    }
                  }}
                />
              ) : isWords ? (
                <LearnedWords
                  cardProgress={allCardProgress}
                  onRemoveWord={handleRemoveLearnedWord}
                  onClose={handleCloseWords}
                  onStartVocab={handleStartStudy}
                />
              ) : mode === "speaking" ? (
                <SpeakingMode
                  session={speakingSession}
                  onOpenSettings={handleOpenSettings}
                />
              ) : mode === "write" ? (
                <WritingMode
                  session={writingSession}
                  onOpenSettings={handleOpenSettings}
                />
              ) : mode === "spell" ? (
                <SpellMode session={spellSession} />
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
