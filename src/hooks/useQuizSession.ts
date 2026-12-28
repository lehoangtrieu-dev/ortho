import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DictionaryEntry, CEFRLevel, CardProgress } from "../types";
import { TOPIC_CODES } from "../types";
import {
  loadCardProgress,
  saveCardProgress,
  buildDailySubset,
  calculateNextReview,
  getFutureDate,
} from "../lib/srs";
import { useAuth } from "../lib/auth";
import { loadSettings, getLocalSettings } from "../lib/settings";
import { triggerCorrectConfetti } from "../lib/confetti";

export type QuizMode = "drag" | "type";

function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function matchInitialCase(word: string, reference: string): string {
  if (!word) return word;
  if (/^[A-Z]/.test(reference)) {
    return word[0].toUpperCase() + word.slice(1);
  }
  return word;
}

function normalizeAnswer(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

function isMultiWordText(text: string): boolean {
  return text.trim().includes(" ");
}

function isInformalIdiom(card?: DictionaryEntry): boolean {
  return Boolean(card?.pos.toLowerCase().includes("informal"));
}

function buildDragOptions(
  currentCard: DictionaryEntry | undefined,
  answer: string,
  wordPool: DictionaryEntry[],
  allWords: string[],
  seed: number,
): string[] {
  if (!currentCard || !answer) return [];

  const rng = createSeededRandom(seed);
  const excluded = new Set<string>([
    normalizeAnswer(answer),
    normalizeAnswer(currentCard.w),
    ...(currentCard.syn ?? []).map((s) => normalizeAnswer(s)),
  ]);

  const targetIsMultiWord =
    isMultiWordText(answer) || isMultiWordText(currentCard.w);

  const distractors: string[] = [];
  const collectUnique = (candidates: string[]) => {
    const shuffled = shuffleWithRng(candidates, rng);
    for (const word of shuffled) {
      if (distractors.length >= 4) break;
      const normalized = normalizeAnswer(word);
      if (!normalized || excluded.has(normalized)) continue;
      excluded.add(normalized);
      distractors.push(matchInitialCase(word.trim(), answer));
    }
  };

  if (targetIsMultiWord) {
    // Keep multi-word cards paired with multi-word distractors so chip length never gives away the answer
    collectUnique(
      wordPool
        .filter(
          (entry) =>
            entry.pos === currentCard.pos && isMultiWordText(entry.w),
        )
        .map((entry) => entry.w),
    );
    if (distractors.length < 4) {
      collectUnique(
        wordPool
          .filter((entry) => isMultiWordText(entry.w))
          .map((entry) => entry.w),
      );
    }
    if (distractors.length < 4) {
      collectUnique(allWords.filter((w) => isMultiWordText(w)));
    }
  } else {
    // Single-word cards draw from single-word candidates (same POS preferred)
    collectUnique(
      wordPool
        .filter(
          (entry) =>
            entry.pos === currentCard.pos && !isMultiWordText(entry.w),
        )
        .map((entry) => entry.w),
    );
    if (distractors.length < 4) {
      collectUnique(
        wordPool
          .filter((entry) => !isMultiWordText(entry.w))
          .map((entry) => entry.w),
      );
    }
    if (distractors.length < 4) {
      collectUnique(allWords.filter((w) => !isMultiWordText(w)));
    }
  }

  // Final safety fallback if a custom pool is tiny
  if (distractors.length < 4) {
    collectUnique(wordPool.map((entry) => entry.w));
  }
  if (distractors.length < 4) {
    collectUnique(allWords);
  }

  return shuffleWithRng([answer, ...distractors], rng);
}

export function useQuizSession(levelsParam?: CEFRLevel[]) {
  const { user, loading: authLoading } = useAuth();
  const [settings, setSettings] = useState(getLocalSettings);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    async function initSettings() {
      setSettingsLoaded(false);
      const data = await loadSettings(user?.uid);
      if (active) {
        setSettings(data);
        setSettingsLoaded(true);
      }
    }
    initSettings();
    return () => {
      active = false;
    };
  }, [user?.uid, authLoading]);

  const queryClient = useQueryClient();

  const levels = useMemo(() => {
    const active =
      levelsParam ??
      (Object.keys(settings.selectedLevels) as CEFRLevel[]).filter(
        (lvl) => settings.selectedLevels[lvl],
      );
    return active;
  }, [levelsParam, settings.selectedLevels]);

  const [cardProgress, setCardProgress] = useState<CardProgress[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    async function initProgress() {
      setIsLoaded(false);
      const data = await loadCardProgress(user?.uid);
      if (active) {
        setCardProgress(data);
        setIsLoaded(true);
      }
    }
    initProgress();
    return () => {
      active = false;
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading || !isLoaded) return;
    saveCardProgress(cardProgress, user?.uid);
  }, [cardProgress, isLoaded, user?.uid, authLoading]);

  const currentTopic = useMemo(() => {
    const target = new Date();
    const start = new Date(target.getFullYear(), 0, 1);
    const diffInMs = target.getTime() - start.getTime();
    const diffInDays = Math.floor(diffInMs / (24 * 60 * 60 * 1000));

    const currentWeekNumber = Math.ceil((diffInDays + start.getDay() + 1) / 7);
    return TOPIC_CODES[currentWeekNumber % TOPIC_CODES.length];
  }, []);

  const {
    data: vocabData,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: [
      "vocab",
      [...levels].sort().join(","),
      settings.newWordsPerDay,
      settings.customWords.join(","),
      user?.uid,
      currentTopic,
    ],
    queryFn: async () => {
      // Fetch words.json to find which level file custom words live in
      let wordsIndex: Record<string, CEFRLevel> = {};
      try {
        const indexRes = await fetch(
          `${import.meta.env.BASE_URL}vocab/words.json`,
        );
        if (indexRes.ok) wordsIndex = await indexRes.json();
      } catch {
        // ignore if index fails
      }

      // Collect all levels needed: selected levels + levels for custom words
      const customLevels = settings.customWords
        .map((w) => wordsIndex[w.toLowerCase()])
        .filter(Boolean) as CEFRLevel[];

      const allLevelsToFetch = Array.from(
        new Set([...levels, ...customLevels]),
      );

      // Fetch all needed files in parallel
      const results = await Promise.all(
        allLevelsToFetch.map(async (lvl) => {
          try {
            const res = await fetch(
              `${import.meta.env.BASE_URL}vocab/${lvl.toLowerCase()}.json`,
            );
            if (!res.ok) return [];
            const data: DictionaryEntry[] = await res.json();
            // Tag each word with its level so IDs never collide
            return data.map((entry) => ({ ...entry, level: lvl }));
          } catch {
            return [];
          }
        }),
      );

      const allData = results.flat();

      const dailyVocab = await buildDailySubset(
        allData,
        levels,
        settings.newWordsPerDay,
        settings.customWords,
        user?.uid,
        currentTopic,
      );

      return {
        dailyVocab,
        wordPool: allData,
        allWords: Object.keys(wordsIndex),
        sessionSeed: Math.floor(Math.random() * 0x7fffffff),
      };
    },
    enabled: !authLoading && settingsLoaded && isLoaded,
    staleTime: 1000 * 60 * 60,
    structuralSharing: false,
  });

  const vocab = vocabData?.dailyVocab;

  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const getWordKey = (w?: DictionaryEntry) => (w ? `${w.level}-${w.id}` : "");

  const activeVocab =
    vocab?.filter((w) => !completedIds.includes(getWordKey(w))) ?? [];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"unanswered" | "correct" | "incorrect">(
    "unanswered",
  );
  const [answeredMode, setAnsweredMode] = useState<QuizMode | null>(null);

  const cardIndex =
    activeVocab.length > 0 ? currentIndex % activeVocab.length : 0;
  const round =
    activeVocab.length > 0 ? Math.floor(currentIndex / activeVocab.length) : 0;

  const currentCard = activeVocab[cardIndex];
  const currentCardProgress = cardProgress.find(
    (item) =>
      item.wordId === currentCard?.id && item.level === currentCard?.level,
  );
  const examples = currentCard?.ex ?? [];
  const sentence = examples.length > 0 ? examples[round % examples.length] : "";
  const answer = sentence.match(/\[(.*?)\]/)?.[1] ?? "";

  // Informal idioms stay in Drag & Drop mode on every review; all other words use
  // Drag & Drop only on first sight (no prior cardProgress), then Fill in the Blank.
  const quizMode: QuizMode =
    status === "unanswered"
      ? !currentCardProgress || isInformalIdiom(currentCard)
        ? "drag"
        : "type"
      : (answeredMode ?? "type");

  const dragOptions = useMemo(() => {
    if (quizMode !== "drag" || !currentCard || !vocabData) return [];
    const cardSeed = hashString(
      `${vocabData.sessionSeed}-${currentCard.level}-${currentCard.id}-${round}`,
    );
    return buildDragOptions(
      currentCard,
      answer,
      vocabData.wordPool,
      vocabData.allWords,
      cardSeed,
    );
  }, [quizMode, currentCard, answer, round, vocabData]);

  const handleAction = () => {
    if (!currentCard) return;

    if (status === "unanswered") {
      setAnsweredMode(quizMode);
      const isCorrect = normalizeAnswer(input) === normalizeAnswer(answer);
      const quality = isCorrect ? 5 : 0;
      setStatus(isCorrect ? "correct" : "incorrect");
      if (isCorrect) {
        triggerCorrectConfetti();
      }

      setCardProgress((prev) => {
        const existing = prev.find(
          (c) => c.wordId === currentCard.id && c.level === currentCard.level,
        );
        const [nextEaseFactor, nextInterval, nextReps] = calculateNextReview(
          existing?.easeFactor ?? 2.5,
          existing?.interval ?? 1,
          existing?.reps ?? 0,
          quality,
        );

        const updatedCard: CardProgress = {
          level: currentCard.level ?? levels[0],
          wordId: currentCard.id,
          reps: nextReps,
          interval: nextInterval,
          easeFactor: nextEaseFactor,
          dueDate: getFutureDate(nextInterval),
        };

        return existing
          ? prev.map((c) =>
              c.wordId === currentCard.id && c.level === currentCard.level
                ? updatedCard
                : c,
            )
          : [...prev, updatedCard];
      });
    } else {
      setInput("");
      setStatus("unanswered");
      setAnsweredMode(null);
      if (status === "correct") {
        setCompletedIds((prev) => [...prev, getWordKey(currentCard)]);
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    }
  };

  const restartSession = () => {
    setCompletedIds([]);
    setCurrentIndex(0);
    setInput("");
    setStatus("unanswered");
    setAnsweredMode(null);
  };

  const refreshSession = () => {
    setSettings(getLocalSettings());
    setCompletedIds([]);
    setCurrentIndex(0);
    setInput("");
    setStatus("unanswered");
    setAnsweredMode(null);
    queryClient.resetQueries({ queryKey: ["vocab"] });
  };

  const removeCardProgressEntry = (level: CEFRLevel, wordId: number) => {
    const targetKey = `${level}-${wordId}`;
    setCardProgress((prev) =>
      prev.filter((c) => !(c.level === level && c.wordId === wordId)),
    );
    setCompletedIds((prev) => prev.filter((k) => k !== targetKey));
  };

  return {
    isLoading:
      authLoading ||
      !settingsLoaded ||
      !isLoaded ||
      isLoading ||
      isFetching ||
      vocab === undefined,
    isComplete: !isLoading && vocab && activeVocab.length === 0,
    currentCard,
    currentWord: currentCard,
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
    cardProgress: currentCardProgress,
    allCardProgress: cardProgress,
    removeCardProgressEntry,
    input,
    setInput,
    handleAction,
    restartSession,
    refreshSession,
  };
}
