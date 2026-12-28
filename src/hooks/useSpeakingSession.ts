import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  CEFRLevel,
  SavedSpeakingReview,
  SpeakingCriteriaBands,
  SpeakingDatabase,
  SpeakingEvaluation,
  SpeakingFullMockSummary,
  SpeakingHistoryEntry,
  SpeakingMockPartResult,
  SpeakingPart,
  SpeakingPromptItem,
  SpeakingRecordedAnswer,
} from "../types";
import {
  speakText,
  stopSpeaking,
  startAudioRecorder,
  type ActiveRecorder,
} from "../lib/audio";
import { evaluateSpeakingPart } from "../lib/gemini";
import {
  deleteSpeakingHistoryEntry,
  getLocalSpeakingHistory,
  getSpeakingSettings,
  loadSpeakingHistory,
  saveSpeakingHistoryEntry,
} from "../lib/settings";
import {
  deleteReviewDetail,
  loadReviewDetail,
  saveReviewDetail,
} from "../lib/reviews";
import { useAuth } from "../lib/auth";
import {
  getSupertonicStatus,
  isSupertonicVoice,
  parseSupertonicVoiceId,
  prefetchSupertonic,
  prepareSupertonicAnalyser,
  subscribeSupertonicStatus,
} from "../lib/supertonic";

function roundIeltsBand(value: number): number {
  return Math.round(value * 2) / 2;
}

function extractCriteriaBands(ev: SpeakingEvaluation): SpeakingCriteriaBands {
  return {
    fluency: ev.criteria.fluencyAndCoherence.band,
    vocabulary: ev.criteria.lexicalResource.band,
    grammar: ev.criteria.grammaticalRangeAndAccuracy.band,
    pronunciation: ev.criteria.pronunciation.band,
  };
}

function deriveTopicLabel(
  part: SpeakingPart,
  clips: SpeakingRecordedAnswer[],
): string {
  if (clips.length === 0) return `Part ${part}`;
  if (part === 2) {
    return clips[0].prompt.cueCard?.title || clips[0].prompt.question;
  }
  const unique = Array.from(
    new Set(clips.map((c) => c.prompt.topicLabel).filter(Boolean)),
  );
  if (unique.length === 0) return `Part ${part}`;
  if (unique.length === 1) return unique[0];
  return `${unique[0]} & ${unique[unique.length - 1]}`;
}

function createHistoryId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type SpeakingPhase =
  | "setup"
  | "examiner"
  | "prep"
  | "recording"
  | "evaluating"
  | "review";

function pickRandomItems<T>(items: T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function buildPart1Prompts(
  db: SpeakingDatabase,
  selectedTopicId: number | "random",
): SpeakingPromptItem[] {
  if (selectedTopicId !== "random") {
    const chosen = db.part1.find((t) => t.id === selectedTopicId);
    if (chosen) {
      return pickRandomItems(chosen.questions, 5).map((q, idx) => ({
        id: `p1-${chosen.id}-${idx}`,
        question: q,
        topicLabel: chosen.topic,
      }));
    }
  }

  // Realistic IELTS Part 1: 1 core opener (2 Qs) + 1 random forecast topic (3 Qs)
  const coreTopics = db.part1.filter((t) => t.isCore);
  const regularTopics = db.part1.filter((t) => !t.isCore);

  const prompts: SpeakingPromptItem[] = [];
  if (coreTopics.length > 0) {
    const core = coreTopics[Math.floor(Math.random() * coreTopics.length)];
    pickRandomItems(core.questions, 2).forEach((q, idx) => {
      prompts.push({
        id: `p1-core-${core.id}-${idx}`,
        question: q,
        topicLabel: core.topic,
      });
    });
  }

  if (regularTopics.length > 0) {
    const seasonal =
      regularTopics[Math.floor(Math.random() * regularTopics.length)];
    pickRandomItems(seasonal.questions, 3).forEach((q, idx) => {
      prompts.push({
        id: `p1-topic-${seasonal.id}-${idx}`,
        question: q,
        topicLabel: seasonal.topic,
      });
    });
  }

  return prompts;
}

function resolveSet(
  db: SpeakingDatabase,
  selectedSetId: number | "random",
  activeSetId: number | null,
) {
  if (selectedSetId !== "random") {
    return db.sets.find((s) => s.id === selectedSetId) ?? db.sets[0];
  }
  if (activeSetId !== null) {
    const found = db.sets.find((s) => s.id === activeSetId);
    if (found) return found;
  }
  return db.sets[Math.floor(Math.random() * db.sets.length)];
}

export function useSpeakingSession() {
  const { user } = useAuth();
  const userId = user?.uid;
  const { data: database, isLoading: dbLoading } = useQuery<SpeakingDatabase>({
    queryKey: ["speaking-forecast"],
    queryFn: async () => {
      const res = await fetch(
        `${import.meta.env.BASE_URL}speaking/forecast.json`,
      );
      if (!res.ok) throw new Error("Failed to load IELTS Speaking forecast.");
      return res.json();
    },
    staleTime: Infinity,
  });

  const { data: wordsIndex } = useQuery<Record<string, CEFRLevel>>({
    queryKey: ["words-index"],
    queryFn: async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}vocab/words.json`);
        return res.ok ? await res.json() : {};
      } catch {
        return {};
      }
    },
    staleTime: Infinity,
  });

  const [part, setPart] = useState<SpeakingPart>(1);
  const [isFullMock, setIsFullMock] = useState(false);
  const [phase, setPhase] = useState<SpeakingPhase>("setup");
  const [selectedPart1TopicId, setSelectedPart1TopicId] = useState<
    number | "random"
  >("random");
  const [selectedSetId, setSelectedSetId] = useState<number | "random">(
    "random",
  );
  const [activeSetId, setActiveSetId] = useState<number | null>(null);

  const [prompts, setPrompts] = useState<SpeakingPromptItem[]>([]);
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);
  const [showText, setShowText] = useState(false);

  const [prepSecondsLeft, setPrepSecondsLeft] = useState(60);
  const [prepNotes, setPrepNotes] = useState("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micAnalyser, setMicAnalyser] = useState<AnalyserNode | null>(null);
  const [examinerAnalyser, setExaminerAnalyser] =
    useState<AnalyserNode | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsStatus, setTtsStatus] = useState(() => getSupertonicStatus());

  const [recordings, setRecordings] = useState<SpeakingRecordedAnswer[]>([]);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);
  const [fullMockSummary, setFullMockSummary] =
    useState<SpeakingFullMockSummary | null>(null);
  const [fullMockPartEvaluations, setFullMockPartEvaluations] = useState<
    Partial<Record<SpeakingPart, SpeakingEvaluation>> | null
  >(null);
  const [isViewingSavedReview, setIsViewingSavedReview] = useState(false);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [history, setHistory] = useState<SpeakingHistoryEntry[]>(() =>
    getLocalSpeakingHistory(),
  );
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<ActiveRecorder | null>(null);
  const speechRunIdRef = useRef(0);
  const replayRunIdRef = useRef(0);
  const recordingsRef = useRef<SpeakingRecordedAnswer[]>([]);
  const mockResultsRef = useRef<Partial<Record<SpeakingPart, SpeakingMockPartResult>>>({});
  const mockEvaluationsRef = useRef<Partial<Record<SpeakingPart, SpeakingEvaluation>>>({});

  useEffect(() => {
    return subscribeSupertonicStatus(setTtsStatus);
  }, []);

  useEffect(() => {
    let active = true;
    void loadSpeakingHistory(userId).then((items) => {
      if (active) setHistory(items);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const revokeRecordings = useCallback((items: SpeakingRecordedAnswer[]) => {
    items.forEach((item) => URL.revokeObjectURL(item.audio.objectUrl));
  }, []);

  const stopActiveMedia = useCallback(() => {
    speechRunIdRef.current += 1;
    replayRunIdRef.current += 1;
    stopSpeaking();
    setIsSpeaking(false);
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    setMicAnalyser(null);
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      stopActiveMedia();
      revokeRecordings(recordingsRef.current);
    };
  }, [stopActiveMedia, revokeRecordings]);

  // Recording elapsed timer + background prefetch of the next question's Supertonic audio
  useEffect(() => {
    if (phase !== "recording") return;
    const interval = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    const nextPrompt = prompts[currentPromptIndex + 1];
    if (nextPrompt && !nextPrompt.cueCard) {
      const settings = getSpeakingSettings();
      if (isSupertonicVoice(settings.voiceURI)) {
        void prefetchSupertonic(nextPrompt.question, {
          voice: parseSupertonicVoiceId(settings.voiceURI),
          speed: settings.speechRate,
        });
      }
    }

    return () => window.clearInterval(interval);
  }, [phase, prompts, currentPromptIndex]);

  const beginRecording = useCallback(async () => {
    stopActiveMedia();
    setError(null);
    setRecordingSeconds(0);
    try {
      const active = await startAudioRecorder();
      recorderRef.current = active;
      setMicAnalyser(active.analyser);
      setPhase("recording");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not access microphone. Please allow microphone permissions.";
      setError(msg);
      setPhase("setup");
    }
  }, [stopActiveMedia]);

  // Part 2 60-second preparation countdown
  useEffect(() => {
    if (phase !== "prep") return;
    if (prepSecondsLeft <= 0) {
      const timer = window.setTimeout(() => {
        void beginRecording();
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      setPrepSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, prepSecondsLeft, beginRecording]);

  const presentPrompt = useCallback(
    async (
      prompt: SpeakingPromptItem,
      targetPart: SpeakingPart,
      resetShowText = true,
    ) => {
      stopActiveMedia();
      setError(null);
      if (resetShowText) {
        setShowText(targetPart === 2);
      }
      setPhase("examiner");

      const runId = speechRunIdRef.current;
      const settings = getSpeakingSettings();
      const spokenText = prompt.cueCard
        ? `Here is your Part 2 topic. ${prompt.cueCard.title}. You have one minute to prepare, and then you should speak for one to two minutes.`
        : prompt.question;

      setExaminerAnalyser(
        isSupertonicVoice(settings.voiceURI)
          ? prepareSupertonicAnalyser()
          : null,
      );
      setIsSpeaking(true);

      try {
        await speakText(spokenText, {
          rate: settings.speechRate,
          voiceURI: settings.voiceURI,
        });
      } finally {
        if (speechRunIdRef.current === runId) {
          setIsSpeaking(false);
        }
      }

      // Ignore if cancelled or user already skipped ahead
      if (speechRunIdRef.current !== runId) return;

      if (targetPart === 2) {
        setPrepSecondsLeft(60);
        setPhase("prep");
      } else {
        await beginRecording();
      }
    },
    [stopActiveMedia, beginRecording],
  );

  const runEvaluation = useCallback(
    async (targetPart: SpeakingPart, clips: SpeakingRecordedAnswer[]) => {
      stopActiveMedia();
      setError(null);
      setPhase("evaluating");

      const settings = getSpeakingSettings();
      try {
        const result = await evaluateSpeakingPart({
          apiKey: settings.geminiApiKey,
          model: settings.geminiModel,
          part: targetPart,
          recordings: clips,
        });
        setEvaluation(result);
        setIsViewingSavedReview(false);
        setPhase("review");

        const criteria = extractCriteriaBands(result);
        const topic = deriveTopicLabel(targetPart, clips);

        if (isFullMock) {
          mockResultsRef.current[targetPart] = {
            part: targetPart,
            topic,
            overallBand: result.overallBand,
            criteria,
          };
          mockEvaluationsRef.current[targetPart] = result;

          const p1 = mockResultsRef.current[1];
          const p2 = mockResultsRef.current[2];
          const p3 = mockResultsRef.current[3];

          if (targetPart === 3 && p1 && p2 && p3) {
            const partsList = [p1, p2, p3];
            const avgCriteria: SpeakingCriteriaBands = {
              fluency: roundIeltsBand(
                partsList.reduce((s, p) => s + p.criteria.fluency, 0) / 3,
              ),
              vocabulary: roundIeltsBand(
                partsList.reduce((s, p) => s + p.criteria.vocabulary, 0) / 3,
              ),
              grammar: roundIeltsBand(
                partsList.reduce((s, p) => s + p.criteria.grammar, 0) / 3,
              ),
              pronunciation: roundIeltsBand(
                partsList.reduce((s, p) => s + p.criteria.pronunciation, 0) / 3,
              ),
            };
            const combinedBand = roundIeltsBand(
              (avgCriteria.fluency +
                avgCriteria.vocabulary +
                avgCriteria.grammar +
                avgCriteria.pronunciation) /
                4,
            );

            const summary: SpeakingFullMockSummary = {
              overallBand: combinedBand,
              criteria: avgCriteria,
              parts: partsList,
            };
            const partEvalsCopy = { ...mockEvaluationsRef.current };
            setFullMockSummary(summary);
            setFullMockPartEvaluations(partEvalsCopy);

            const id = createHistoryId();
            const date = new Date().toISOString();
            const entryTopic = p2.topic || topic;

            const entry: SpeakingHistoryEntry = {
              id,
              date,
              part: "full",
              topic: entryTopic,
              overallBand: combinedBand,
              criteria: avgCriteria,
              hasReview: true,
            };
            const savedReview: SavedSpeakingReview = {
              id,
              kind: "speaking",
              date,
              part: "full",
              topic: entryTopic,
              evaluation: result,
              fullMockSummary: summary,
              partEvaluations: partEvalsCopy,
            };

            const [updated] = await Promise.all([
              saveSpeakingHistoryEntry(entry, userId),
              saveReviewDetail(savedReview, userId),
            ]);
            setHistory(updated);
          } else {
            setFullMockSummary(null);
            setFullMockPartEvaluations(null);
          }
        } else {
          setFullMockSummary(null);
          setFullMockPartEvaluations(null);
          const id = createHistoryId();
          const date = new Date().toISOString();
          const entry: SpeakingHistoryEntry = {
            id,
            date,
            part: targetPart,
            topic,
            overallBand: result.overallBand,
            criteria,
            hasReview: true,
          };
          const savedReview: SavedSpeakingReview = {
            id,
            kind: "speaking",
            date,
            part: targetPart,
            topic,
            evaluation: result,
          };
          const [updated] = await Promise.all([
            saveSpeakingHistoryEntry(entry, userId),
            saveReviewDetail(savedReview, userId),
          ]);
          setHistory(updated);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to evaluate your speaking response.";
        setError(msg);
        // Stay on evaluating/error state while preserving recordings for retry
        setPhase("review");
      }
    },
    [stopActiveMedia, isFullMock, userId],
  );

  const startPartWithPrompts = useCallback(
    async (targetPart: SpeakingPart, nextPrompts: SpeakingPromptItem[]) => {
      if (nextPrompts.length === 0) return;
      revokeRecordings(recordingsRef.current);
      recordingsRef.current = [];
      setRecordings([]);
      setEvaluation(null);
      setIsViewingSavedReview(false);
      setFullMockPartEvaluations(null);
      setError(null);
      setPrepNotes("");
      setPrompts(nextPrompts);
      setCurrentPromptIndex(0);
      setPart(targetPart);
      await presentPrompt(nextPrompts[0], targetPart, true);
    },
    [presentPrompt, revokeRecordings],
  );

  const startPart = useCallback(
    async (overridePart?: SpeakingPart) => {
      if (!database) return;

      if (isFullMock && !overridePart) {
        mockResultsRef.current = {};
        mockEvaluationsRef.current = {};
        setFullMockSummary(null);
        setFullMockPartEvaluations(null);
        setActiveSetId(null);
        const p1Prompts = buildPart1Prompts(database, "random");
        await startPartWithPrompts(1, p1Prompts);
        return;
      }

      const targetPart = overridePart ?? part;
      setFullMockSummary(null);

      if (targetPart === 1) {
        const p1Prompts = buildPart1Prompts(database, selectedPart1TopicId);
        await startPartWithPrompts(1, p1Prompts);
        return;
      }

      const chosenSet = resolveSet(database, selectedSetId, activeSetId);
      if (!chosenSet) return;
      setActiveSetId(chosenSet.id);

      if (targetPart === 2) {
        const p2Prompt: SpeakingPromptItem = {
          id: `p2-${chosenSet.id}`,
          question: chosenSet.cueCard.title,
          topicLabel: "Cue Card",
          cueCard: chosenSet.cueCard,
        };
        await startPartWithPrompts(2, [p2Prompt]);
      } else {
        const p3Prompts = pickRandomItems(chosenSet.part3Questions, 4).map(
          (q, idx) => ({
            id: `p3-${chosenSet.id}-${idx}`,
            question: q,
            topicLabel: chosenSet.cueCard.title,
          }),
        );
        await startPartWithPrompts(3, p3Prompts);
      }
    },
    [
      database,
      isFullMock,
      part,
      selectedPart1TopicId,
      selectedSetId,
      activeSetId,
      startPartWithPrompts,
    ],
  );

  const replayQuestion = useCallback(async () => {
    const prompt = prompts[currentPromptIndex];
    if (!prompt) return;

    // If replayed while examiner is still introducing/asking, re-run presentPrompt
    // so auto-transition to prep/recording still fires when done.
    if (phase === "examiner") {
      await presentPrompt(prompt, part, false);
      return;
    }

    replayRunIdRef.current += 1;
    const runId = replayRunIdRef.current;
    stopSpeaking();
    const settings = getSpeakingSettings();
    const spokenText = prompt.cueCard
      ? `${prompt.cueCard.title}. You should say: ${prompt.cueCard.bullets.join(". ")}`
      : prompt.question;

    setExaminerAnalyser(
      isSupertonicVoice(settings.voiceURI)
        ? prepareSupertonicAnalyser()
        : null,
    );
    setIsSpeaking(true);
    try {
      await speakText(spokenText, {
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    } finally {
      if (replayRunIdRef.current === runId) {
        setIsSpeaking(false);
      }
    }
  }, [prompts, currentPromptIndex, phase, part, presentPrompt]);

  const skipExaminerToAnswer = useCallback(async () => {
    stopActiveMedia();
    if (part === 2) {
      setPrepSecondsLeft(60);
      setPhase("prep");
    } else {
      await beginRecording();
    }
  }, [part, stopActiveMedia, beginRecording]);

  const startRecordingNow = useCallback(async () => {
    await beginRecording();
  }, [beginRecording]);

  const rerecordCurrent = useCallback(async () => {
    await beginRecording();
  }, [beginRecording]);

  const finishCurrentAnswer = useCallback(async () => {
    const prompt = prompts[currentPromptIndex];
    if (!prompt || !recorderRef.current) return;

    const active = recorderRef.current;
    recorderRef.current = null;
    setMicAnalyser(null);

    try {
      const audio = await active.stop();
      const nextClips = [...recordingsRef.current, { prompt, audio }];
      recordingsRef.current = nextClips;
      setRecordings(nextClips);

      const nextIndex = currentPromptIndex + 1;
      if (nextIndex < prompts.length) {
        const waitRunId = speechRunIdRef.current;
        setCurrentPromptIndex(nextIndex);
        // Brief pause after releasing the mic so OS/Bluetooth audio output settles before next question
        await new Promise((r) => window.setTimeout(r, 300));
        if (speechRunIdRef.current !== waitRunId) return;
        await presentPrompt(prompts[nextIndex], part, true);
      } else {
        await runEvaluation(part, nextClips);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save recording.";
      setError(msg);
      setPhase("setup");
    }
  }, [prompts, currentPromptIndex, part, presentPrompt, runEvaluation]);

  const retryEvaluation = useCallback(async () => {
    if (recordingsRef.current.length === 0) return;
    await runEvaluation(part, recordingsRef.current);
  }, [part, runEvaluation]);

  const repeatCurrentPart = useCallback(async () => {
    if (prompts.length === 0) {
      await startPart(part);
      return;
    }
    await startPartWithPrompts(part, prompts);
  }, [part, prompts, startPart, startPartWithPrompts]);

  const continueToNextPart = useCallback(async () => {
    if (!database) return;

    if (part === 1) {
      // Pick a fresh Part 2+3 set unless user pinned one (Full Mock always picks random)
      const nextSet =
        !isFullMock && selectedSetId !== "random"
          ? database.sets.find((s) => s.id === selectedSetId) ?? database.sets[0]
          : database.sets[Math.floor(Math.random() * database.sets.length)];
      setActiveSetId(nextSet.id);
      const p2Prompt: SpeakingPromptItem = {
        id: `p2-${nextSet.id}`,
        question: nextSet.cueCard.title,
        topicLabel: "Cue Card",
        cueCard: nextSet.cueCard,
      };
      await startPartWithPrompts(2, [p2Prompt]);
    } else if (part === 2) {
      // Continue into the EXACT matching Part 3 questions for this Part 2 cue card
      const matchedSet = resolveSet(
        database,
        isFullMock ? "random" : selectedSetId,
        activeSetId,
      );
      const p3Prompts = pickRandomItems(matchedSet.part3Questions, 4).map(
        (q, idx) => ({
          id: `p3-${matchedSet.id}-${idx}`,
          question: q,
          topicLabel: matchedSet.cueCard.title,
        }),
      );
      await startPartWithPrompts(3, p3Prompts);
    } else {
      // Finished Part 3 -> start a fresh test back at setup
      stopActiveMedia();
      revokeRecordings(recordingsRef.current);
      recordingsRef.current = [];
      mockResultsRef.current = {};
      mockEvaluationsRef.current = {};
      setRecordings([]);
      setEvaluation(null);
      setFullMockSummary(null);
      setFullMockPartEvaluations(null);
      setIsViewingSavedReview(false);
      setError(null);
      setActiveSetId(null);
      setPart(1);
      setPhase("setup");
    }
  }, [
    database,
    isFullMock,
    part,
    selectedSetId,
    activeSetId,
    startPartWithPrompts,
    stopActiveMedia,
    revokeRecordings,
  ]);

  const backToSetup = useCallback(() => {
    stopActiveMedia();
    revokeRecordings(recordingsRef.current);
    recordingsRef.current = [];
    mockResultsRef.current = {};
    mockEvaluationsRef.current = {};
    setRecordings([]);
    setEvaluation(null);
    setFullMockSummary(null);
    setFullMockPartEvaluations(null);
    setIsViewingSavedReview(false);
    setError(null);
    setPhase("setup");
  }, [stopActiveMedia, revokeRecordings]);

  const selectPart = useCallback(
    (nextPart: SpeakingPart) => {
      stopActiveMedia();
      setIsFullMock(false);
      setPart(nextPart);
      setFullMockSummary(null);
      setError(null);
      setPhase("setup");
    },
    [stopActiveMedia],
  );

  const selectFullMock = useCallback(() => {
    stopActiveMedia();
    setIsFullMock(true);
    setPart(1);
    setFullMockSummary(null);
    setError(null);
    setPhase("setup");
  }, [stopActiveMedia]);

  const openHistoryEntry = useCallback(
    async (entry: SpeakingHistoryEntry) => {
      setError(null);
      setLoadingReviewId(entry.id);
      try {
        const saved = await loadReviewDetail<SavedSpeakingReview>(
          entry.id,
          userId,
        );
        if (!saved) {
          setError("No saved transcript for this older session.");
          return;
        }
        stopActiveMedia();
        revokeRecordings(recordingsRef.current);
        recordingsRef.current = [];
        setRecordings([]);
        setIsFullMock(saved.part === "full");
        setPart(saved.part === "full" ? 3 : saved.part);
        setEvaluation(saved.evaluation);
        setFullMockSummary(saved.fullMockSummary ?? null);
        setFullMockPartEvaluations(saved.partEvaluations ?? null);
        setIsViewingSavedReview(true);
        setPhase("review");
      } finally {
        setLoadingReviewId((prev) => (prev === entry.id ? null : prev));
      }
    },
    [userId, stopActiveMedia, revokeRecordings],
  );

  const removeHistoryEntry = useCallback(
    async (id: string) => {
      const [updated] = await Promise.all([
        deleteSpeakingHistoryEntry(id, userId),
        deleteReviewDetail(id, userId),
      ]);
      setHistory(updated);
    },
    [userId],
  );

  const shuffleSelection = useCallback(() => {
    if (!database) return;
    if (part === 1) {
      const picked =
        database.part1[Math.floor(Math.random() * database.part1.length)];
      if (picked) setSelectedPart1TopicId(picked.id);
    } else {
      const picked =
        database.sets[Math.floor(Math.random() * database.sets.length)];
      if (picked) {
        setSelectedSetId(picked.id);
        setActiveSetId(picked.id);
      }
    }
  }, [database, part]);

  return {
    database,
    wordsIndex: wordsIndex ?? {},
    isLoading: dbLoading,
    part,
    isFullMock,
    phase,
    selectedPart1TopicId,
    setSelectedPart1TopicId,
    selectedSetId,
    setSelectedSetId,
    prompts,
    currentPrompt: prompts[currentPromptIndex] ?? null,
    currentPromptIndex,
    showText,
    toggleShowText: () => setShowText((prev) => !prev),
    prepSecondsLeft,
    prepNotes,
    setPrepNotes,
    recordingSeconds,
    micAnalyser,
    examinerAnalyser,
    isSpeaking,
    isTtsBusy:
      ttsStatus.state === "loading" || ttsStatus.state === "synthesizing",
    ttsStatusMessage: ttsStatus.message,
    recordings,
    evaluation,
    fullMockSummary,
    fullMockPartEvaluations,
    isViewingSavedReview,
    loadingReviewId,
    history,
    error,
    selectPart,
    selectFullMock,
    openHistoryEntry,
    removeHistoryEntry,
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
  };
}
