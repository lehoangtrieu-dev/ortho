import { useState, useEffect } from "react";
import { motion, cubicBezier } from "framer-motion";
import { useQuizSession } from "./hooks/useQuizSession";
import { useSpeakingSession } from "./hooks/useSpeakingSession";
import { getSpeakingSettings } from "./lib/settings";
import {
  isSupertonicVoice,
  parseSupertonicVoiceId,
  prefetchSupertonic,
  warmupSupertonicIfSelected,
} from "./lib/supertonic";
import { SessionBumper } from "./components/SessionBumper";
import { Navbar } from "./components/Navbar";
import { CompletionScreen } from "./components/CompletionScreen";
import { FillInTheBlank } from "./components/FillInTheBlank";
import { DragAndDrop } from "./components/DragAndDrop";
import { SpeakingMode } from "./components/SpeakingMode";
import { WordHeader } from "./components/WordHeader";
import { ExampleList } from "./components/ExampleList";
import { TagGroup } from "./components/TagGroup";
import { Button } from "./components/Button";
import { Settings } from "./components/Settings";
import { Loader2 } from "lucide-react";
import { TOPIC_MAPPING, type AppMode } from "./types";

const MODE_STORAGE_KEY = "ortho_app_mode";

function getInitialMode(): AppMode {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === "speaking"
      ? "speaking"
      : "vocab";
  } catch {
    return "vocab";
  }
}

export const App = () => {
  const [mode, setMode] = useState<AppMode>(getInitialMode);
  const [isSettings, setIsSettings] = useState(false);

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

  const speakingSession = useSpeakingSession();

  const handleModeChange = (nextMode: AppMode) => {
    if (mode === "speaking") {
      speakingSession.backToSetup();
    }
    setMode(nextMode);
    setIsSettings(false);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage failure
    }
  };

  const isLearning =
    mode === "vocab" &&
    Boolean(currentWord) &&
    !isSettings &&
    !isLoading &&
    !isComplete;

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

  const isSpeakingActive =
    speakingSession.phase !== "setup" && speakingSession.phase !== "review";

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

  const animationKey =
    mode === "speaking"
      ? `speaking-${isSettings}-${speakingStage}`
      : `vocab-${isSettings}-${isLoading}-${status}`;

  return (
    <div className="flex flex-col h-dvh overflow-hidden">
      {mode === "vocab" && (
        <SessionBumper
          topicTitle={TOPIC_MAPPING[currentTopic]}
          levels={levels}
        />
      )}
      <Navbar
        mode={mode}
        onModeChange={handleModeChange}
        speakingPart={speakingSession.part}
        speakingProgress={speakingProgress}
        speakingTopic={speakingTopic}
        completedIds={completedIds}
        totalVocab={vocab?.length || 1}
        cardProgress={cardProgress}
        isSettings={isSettings}
        isLearning={isLearning}
        setIsSettings={setIsSettings}
      />
      <motion.div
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
        <div className="my-auto w-full flex flex-col items-center text-xl sm:text-3xl">
          {isSettings ? (
            <Settings
              initialTab={mode}
              onClose={() => {
                setIsSettings(false);
                if (mode === "vocab") {
                  refreshSession();
                }
              }}
            />
          ) : mode === "speaking" ? (
            <SpeakingMode
              session={speakingSession}
              onOpenSettings={() => setIsSettings(true)}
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
                    <ExampleList title="Pattern" examples={[currentWord.pat]} />
                    <TagGroup title="Collocations" items={currentWord.col} />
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
      </motion.div>
    </div>
  );
};
