import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type { CEFRLevel, DictionaryEntry } from "../types";
import { useVocabCorpus } from "./useVocabCorpus";
import {
  getLocalSettings,
  getLocalSpellBest,
  getSpeakingSettings,
  loadSpellBest,
  saveSpellBest,
} from "../lib/settings";
import { useAuth } from "../lib/auth";
import { speakText, stopSpeaking } from "../lib/audio";
import {
  getSupertonicStatus,
  isSupertonicVoice,
  parseSupertonicVoiceId,
  prefetchSupertonic,
  prepareSupertonicAnalyser,
  subscribeSupertonicStatus,
} from "../lib/supertonic";
import {
  triggerCorrectConfetti,
  triggerCompletionConfetti,
} from "../lib/confetti";

export type SpellPhase = "playing" | "retype" | "feedback" | "gameover";

export interface SpellMissedItem {
  entry: DictionaryEntry;
  attempt: string;
}

export const SPELL_MAX_LIVES = 3;

const LEVEL_ORDER: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1"];
const LOOKAHEAD_COUNT = 3;

function wordDifficultyScore(entry: DictionaryEntry): number {
  const levelIdx = Math.max(0, LEVEL_ORDER.indexOf(entry.level));
  const w = entry.w.toLowerCase();
  let bonus = 0;
  if (/(.)\1/.test(w)) bonus += 3;
  if (/(ph|gh|ough|tion|sion|cious|tious|ie|ei|qu)/.test(w)) bonus += 3;
  if (w.includes("-")) bonus += 2;
  return levelIdx * 100 + Math.min(25, w.length * 1.5) + bonus;
}

function entryKey(entry: DictionaryEntry): string {
  return `${entry.level}-${entry.id}`;
}

function pickFromTier(
  tiers: [DictionaryEntry[], DictionaryEntry[], DictionaryEntry[]],
  score: number,
  usedKeys: Set<string>,
  excludeKeys: Set<string>,
): DictionaryEntry | null {
  const preferredTier = score < 3 ? 0 : score < 7 ? 1 : 2;
  const order =
    preferredTier === 0
      ? [0, 1, 2]
      : preferredTier === 1
        ? [1, 2, 0]
        : [2, 1, 0];

  for (const idx of order) {
    const candidates = tiers[idx].filter((e) => {
      const k = entryKey(e);
      return !usedKeys.has(k) && !excludeKeys.has(k);
    });
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
  }

  const all = [...tiers[0], ...tiers[1], ...tiers[2]].filter(
    (e) => !excludeKeys.has(entryKey(e)),
  );
  if (all.length === 0) return null;
  usedKeys.clear();
  return all[Math.floor(Math.random() * all.length)];
}

function fillLookaheadQueue(
  existing: DictionaryEntry[],
  tiers: [DictionaryEntry[], DictionaryEntry[], DictionaryEntry[]],
  baseScore: number,
  usedKeys: Set<string>,
  currentKey?: string,
): DictionaryEntry[] {
  const queue = [...existing];
  const excluded = new Set<string>(queue.map(entryKey));
  if (currentKey) excluded.add(currentKey);

  while (queue.length < LOOKAHEAD_COUNT) {
    const picked = pickFromTier(
      tiers,
      baseScore + queue.length + 1,
      usedKeys,
      excluded,
    );
    if (!picked) break;
    const k = entryKey(picked);
    excluded.add(k);
    queue.push(picked);
  }
  return queue;
}

export function blankExampleSentence(entry: DictionaryEntry): string {
  const raw = entry.ex?.[0] ?? "";
  if (!raw) return "";
  return raw.replace(/\[.*?\]/g, "_____");
}

export function cleanExampleForSpeech(entry: DictionaryEntry): string {
  const raw = entry.ex?.[0] ?? "";
  if (!raw) return "";
  return raw.replace(/\[(.*?)\]/g, "$1");
}

export function useSpellSession(isActiveMode: boolean) {
  const { user } = useAuth();
  const corpus = useVocabCorpus();

  const [settingsTick, setSettingsTick] = useState(0);
  const [phase, setPhase] = useState<SpellPhase>("playing");

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => getLocalSpellBest());
  const [isNewBest, setIsNewBest] = useState(false);
  const [livesLeft, setLivesLeft] = useState<number>(SPELL_MAX_LIVES);

  const [currentWord, setCurrentWord] = useState<DictionaryEntry | null>(null);
  const [upcomingWords, setUpcomingWords] = useState<DictionaryEntry[]>([]);
  const [input, setInput] = useState("");
  const [lastAttempt, setLastAttempt] = useState("");
  const [lastResult, setLastResult] = useState<"correct" | "incorrect" | null>(
    null,
  );
  const [shakeNonce, setShakeNonce] = useState(0);
  const [showDefinition, setShowDefinition] = useState(false);
  const [showSentence, setShowSentence] = useState(false);
  const [missedWords, setMissedWords] = useState<SpellMissedItem[]>([]);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [examinerAnalyser, setExaminerAnalyser] =
    useState<AnalyserNode | null>(null);
  const [ttsStatus, setTtsStatus] = useState(() => getSupertonicStatus());

  const usedKeysRef = useRef<Set<string>>(new Set());
  const speechRunIdRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeSupertonicStatus(setTtsStatus);
  }, []);

  // Sync spelling personal best with Firestore whenever auth state changes
  useEffect(() => {
    let active = true;
    void loadSpellBest(user?.uid).then((syncedBest) => {
      if (active) {
        setBest((prev) => Math.max(prev, syncedBest));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const activeLevels = useMemo<CEFRLevel[]>(() => {
    void settingsTick;
    const saved = getLocalSettings().selectedLevels;
    const ordered = LEVEL_ORDER.filter((lvl) => Boolean(saved?.[lvl]));
    return ordered.length > 0 ? ordered : ["B1", "B2"];
  }, [settingsTick]);

  // Single-word pool sorted by progressive difficulty across user's selected Vocab levels
  const tiers = useMemo<
    [DictionaryEntry[], DictionaryEntry[], DictionaryEntry[]]
  >(() => {
    const levelSet = new Set<CEFRLevel>(activeLevels);
    const eligible = corpus.entries
      .filter((e) => {
        if (!levelSet.has(e.level)) return false;
        const w = e.w.trim();
        return w.length >= 3 && !/\s/.test(w);
      })
      .sort((a, b) => wordDifficultyScore(a) - wordDifficultyScore(b));

    if (eligible.length === 0) return [[], [], []];

    const cut1 = Math.max(1, Math.floor(eligible.length / 3));
    const cut2 = Math.max(cut1 + 1, Math.floor((eligible.length * 2) / 3));
    return [
      eligible.slice(0, cut1),
      eligible.slice(cut1, cut2),
      eligible.slice(cut2),
    ];
  }, [corpus.entries, activeLevels]);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(() => {
    clearAdvanceTimer();
    speechRunIdRef.current += 1;
    stopSpeaking();
    setIsSpeaking(false);
  }, [clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const speakUtterance = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    speechRunIdRef.current += 1;
    const runId = speechRunIdRef.current;
    stopSpeaking();

    const settings = getSpeakingSettings();
    setExaminerAnalyser(
      isSupertonicVoice(settings.voiceURI)
        ? prepareSupertonicAnalyser()
        : null,
    );
    setIsSpeaking(true);

    try {
      await speakText(clean, {
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    } finally {
      if (speechRunIdRef.current === runId) {
        setIsSpeaking(false);
      }
    }
  }, []);

  const startRun = useCallback(() => {
    stopAudio();
    usedKeysRef.current.clear();

    const levelSet = new Set(activeLevels);
    const validQueued = upcomingWords.filter((w) => levelSet.has(w.level));

    const first =
      validQueued[0] ??
      pickFromTier(tiers, 0, usedKeysRef.current, new Set<string>());
    if (!first) return;

    const firstKey = entryKey(first);
    usedKeysRef.current.add(firstKey);

    const restQueue = fillLookaheadQueue(
      validQueued.slice(1),
      tiers,
      0,
      usedKeysRef.current,
      firstKey,
    );

    setScore(0);
    setBest((prev) => Math.max(prev, getLocalSpellBest()));
    setIsNewBest(false);
    setLivesLeft(SPELL_MAX_LIVES);
    setMissedWords([]);
    setCurrentWord(first);
    setUpcomingWords(restQueue);
    setInput("");
    setLastAttempt("");
    setLastResult(null);
    setShakeNonce(0);
    setShowDefinition(false);
    setShowSentence(false);
    setPhase("playing");

    void speakUtterance(first.w);
  }, [stopAudio, activeLevels, upcomingWords, tiers, speakUtterance]);

  // Immediately start a run as soon as Spelling mode is active and corpus is loaded
  useEffect(() => {
    if (!isActiveMode) return;
    if (corpus.isLoading) return;
    if (currentWord !== null || phase === "gameover") return;

    const total = tiers[0].length + tiers[1].length + tiers[2].length;
    if (total === 0) return;

    const timer = window.setTimeout(() => {
      startRun();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isActiveMode, corpus.isLoading, currentWord, phase, tiers, startRun]);

  // Pre-seed next run's lookahead while on Game Over so "Play Again" starts in 0ms
  useEffect(() => {
    if (!isActiveMode || phase !== "gameover") return;
    const total = tiers[0].length + tiers[1].length + tiers[2].length;
    if (total === 0) return;

    const timer = window.setTimeout(() => {
      setUpcomingWords((prev) => {
        const levelSet = new Set(activeLevels);
        const validPrev = prev.filter((w) => levelSet.has(w.level));
        if (validPrev.length >= LOOKAHEAD_COUNT) return validPrev;
        return fillLookaheadQueue(validPrev, tiers, -1, new Set<string>());
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isActiveMode, phase, tiers, activeLevels]);

  // Sequentially pregenerate ONLY the upcoming words (never sentences) in the background
  useEffect(() => {
    if (!isActiveMode || upcomingWords.length === 0) return;
    if (ttsStatus.state !== "ready") return;

    const settings = getSpeakingSettings();
    if (!isSupertonicVoice(settings.voiceURI)) return;

    const voice = parseSupertonicVoiceId(settings.voiceURI);
    const speed = settings.speechRate;
    let cancelled = false;

    const runPrefetch = async () => {
      for (const word of upcomingWords) {
        if (cancelled) return;
        await prefetchSupertonic(word.w, { voice, speed });
      }
    };

    void runPrefetch();
    return () => {
      cancelled = true;
    };
  }, [isActiveMode, upcomingWords, ttsStatus.state]);

  const advanceToNextWord = useCallback(
    (nextScoreValue: number) => {
      clearAdvanceTimer();

      const next =
        upcomingWords[0] ??
        pickFromTier(
          tiers,
          nextScoreValue,
          usedKeysRef.current,
          currentWord ? new Set([entryKey(currentWord)]) : new Set<string>(),
        );
      if (!next) {
        setPhase("gameover");
        return;
      }

      const nextKey = entryKey(next);
      usedKeysRef.current.add(nextKey);

      const replenished = fillLookaheadQueue(
        upcomingWords.slice(1),
        tiers,
        nextScoreValue,
        usedKeysRef.current,
        nextKey,
      );

      setCurrentWord(next);
      setUpcomingWords(replenished);
      setInput("");
      setLastAttempt("");
      setLastResult(null);
      setShowDefinition(false);
      setShowSentence(false);
      setPhase("playing");

      void speakUtterance(next.w);
    },
    [clearAdvanceTimer, upcomingWords, tiers, currentWord, speakUtterance],
  );

  const submitAnswer = useCallback(() => {
    if (!currentWord) return;
    const attempt = input.trim();
    if (!attempt) return;

    const matchesTarget =
      attempt.toLowerCase() === currentWord.w.trim().toLowerCase();

    // Retype phase: require typing the missed word cleanly once before moving on
    if (phase === "retype") {
      if (matchesTarget) {
        if (livesLeft <= 0) {
          stopSpeaking();
          setIsSpeaking(false);
          setPhase("gameover");
          if (isNewBest && score > 0) {
            triggerCompletionConfetti();
          }
        } else {
          advanceToNextWord(score);
        }
      } else {
        setShakeNonce((n) => n + 1);
      }
      return;
    }

    if (phase !== "playing") return;

    setLastAttempt(attempt);

    if (matchesTarget) {
      const nextScore = score + 1;
      setScore(nextScore);
      setLastResult("correct");
      setPhase("feedback");
      triggerCorrectConfetti();

      const currentBest = Math.max(best, getLocalSpellBest());
      if (nextScore > currentBest) {
        setBest(nextScore);
        setIsNewBest(true);
        void saveSpellBest(nextScore, user?.uid);
      }

      clearAdvanceTimer();
      advanceTimerRef.current = window.setTimeout(() => {
        advanceToNextWord(nextScore);
      }, 650);
    } else {
      const remaining = livesLeft - 1;
      setLivesLeft(remaining);
      setLastResult("incorrect");
      setShakeNonce((n) => n + 1);
      setMissedWords((prev) => [...prev, { entry: currentWord, attempt }]);
      setInput("");
      setPhase("retype");
    }
  }, [
    phase,
    currentWord,
    input,
    score,
    best,
    isNewBest,
    livesLeft,
    user?.uid,
    clearAdvanceTimer,
    advanceToNextWord,
  ]);

  const continueAfterFeedback = useCallback(() => {
    if (phase !== "feedback") return;
    advanceToNextWord(score);
  }, [phase, advanceToNextWord, score]);

  const replayWord = useCallback(() => {
    if (!currentWord) return;
    void speakUtterance(currentWord.w);
  }, [currentWord, speakUtterance]);

  const speakSentence = useCallback(() => {
    if (!currentWord) return;
    setShowSentence(true);
    const spoken = cleanExampleForSpeech(currentWord);
    if (spoken) {
      void speakUtterance(spoken);
    }
  }, [currentWord, speakUtterance]);

  const resetSession = useCallback(() => {
    stopAudio();
    setPhase("playing");
    setCurrentWord(null);
    setInput("");
    setLastResult(null);
    setSettingsTick((t) => t + 1);
  }, [stopAudio]);

  const refreshLevels = useCallback(() => {
    stopAudio();
    setCurrentWord(null);
    setUpcomingWords([]);
    setPhase("playing");
    setLastResult(null);
    setSettingsTick((t) => t + 1);
  }, [stopAudio]);

  return {
    isLoading: corpus.isLoading || (currentWord === null && phase !== "gameover"),
    activeLevels,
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
    shakeNonce,
    showDefinition,
    revealDefinition: () => setShowDefinition(true),
    showSentence,
    revealSentence: () => setShowSentence(true),
    missedWords,
    isSpeaking,
    examinerAnalyser,
    isTtsBusy:
      isSpeaking &&
      isSupertonicVoice(getSpeakingSettings().voiceURI) &&
      (ttsStatus.state === "loading" || ttsStatus.state === "synthesizing"),
    ttsStatusMessage: ttsStatus.message,
    startRun,
    submitAnswer,
    continueAfterFeedback,
    replayWord,
    speakWord: speakUtterance,
    speakSentence,
    resetSession,
    refreshLevels,
  };
}
