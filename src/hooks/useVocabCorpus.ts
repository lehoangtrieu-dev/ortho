import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CEFRLevel, DictionaryEntry, TopicCode } from "../types";

const ALL_LEVELS: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1"];

export interface PlayableCard {
  id: string;
  entry: DictionaryEntry;
  sentence: string;
  answer: string;
  dragOptions: string[];
}

export interface ShowcaseData {
  dragEntry: DictionaryEntry;
  dragSentence: string;
  dragAnswer: string;
  dragChips: string[];
  detailsEntry: DictionaryEntry;
}

export interface VocabCorpus {
  entries: DictionaryEntry[];
  totalWords: number;
  levelCounts: Record<CEFRLevel, number>;
  isLoading: boolean;
  isError: boolean;
}

function createSeededRng(seed: number): () => number {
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
  return /^[A-Z]/.test(reference)
    ? word[0].toUpperCase() + word.slice(1)
    : word;
}

export function extractTargetWord(sentence: string, fallback: string): string {
  return sentence.match(/\[(.*?)\]/)?.[1] ?? fallback;
}

function buildDistractors(
  entry: DictionaryEntry,
  answer: string,
  pool: DictionaryEntry[],
  rng: () => number,
  count = 4,
): string[] {
  const excluded = new Set<string>([
    answer.trim().toLowerCase(),
    entry.w.trim().toLowerCase(),
    ...(entry.syn ?? []).map((s) => s.trim().toLowerCase()),
  ]);

  const distractors: string[] = [];
  const collect = (candidates: string[]) => {
    for (const word of shuffleWithRng(candidates, rng)) {
      if (distractors.length >= count) break;
      const normalized = word.trim().toLowerCase();
      if (!normalized || excluded.has(normalized)) continue;
      excluded.add(normalized);
      distractors.push(matchInitialCase(word.trim(), answer));
    }
  };

  collect(pool.filter((w) => w.pos === entry.pos).map((w) => w.w));
  if (distractors.length < count) {
    collect(pool.map((w) => w.w));
  }

  return distractors;
}

export function pickRandomHeroBatch(
  entries: DictionaryEntry[],
  activeLevels: CEFRLevel[],
  seed: number,
  count = 4,
): PlayableCard[] {
  if (entries.length === 0) return [];

  const rng = createSeededRng(seed);
  const levelSet = new Set(activeLevels);
  const scoped =
    levelSet.size > 0
      ? entries.filter((e) => levelSet.has(e.level))
      : entries;

  const isEligible = (e: DictionaryEntry) =>
    e.ex?.length > 0 && /\[(.*?)\]/.test(e.ex[0]) && Boolean(e.defn);

  const eligible = scoped.filter(isEligible);
  const source =
    eligible.length >= count ? eligible : entries.filter(isEligible);
  if (source.length === 0) return [];

  const picked = shuffleWithRng(source, rng).slice(0, count);

  return picked.map((entry, idx) => {
    const sentence = entry.ex[0];
    const answer = extractTargetWord(sentence, entry.w);
    const distractors = buildDistractors(entry, answer, entries, rng, 4);
    return {
      id: `${seed}-${entry.level}-${entry.id}-${idx}`,
      entry,
      sentence,
      answer,
      dragOptions: shuffleWithRng([answer, ...distractors], rng),
    };
  });
}

export function buildTopicSamples(
  entries: DictionaryEntry[],
  topics: readonly TopicCode[],
  seed: number,
): Partial<Record<TopicCode, DictionaryEntry>> {
  const rng = createSeededRng(seed ^ 0x9e3779b9);
  const result: Partial<Record<TopicCode, DictionaryEntry>> = {};
  const usedKeys = new Set<string>();

  for (const topic of topics) {
    const matches = entries.filter(
      (e) =>
        e.top?.includes(topic) &&
        e.ex?.length > 0 &&
        /\[(.*?)\]/.test(e.ex[0]) &&
        Boolean(e.defn) &&
        (e.col?.length ?? 0) > 0,
    );

    const preferred = matches.filter(
      (e) =>
        (e.level === "B2" || e.level === "C1" || e.level === "B1") &&
        !usedKeys.has(`${e.level}-${e.id}`),
    );
    const pool = preferred.length > 0 ? preferred : matches;
    if (pool.length === 0) continue;

    const chosen = pool[Math.floor(rng() * pool.length)];
    usedKeys.add(`${chosen.level}-${chosen.id}`);
    result[topic] = chosen;
  }

  return result;
}

export function pickShowcaseData(
  entries: DictionaryEntry[],
  seed: number,
): ShowcaseData | null {
  if (entries.length === 0) return null;

  const rng = createSeededRng(seed ^ 0x517cc1b7);
  const rich = entries.filter(
    (e) =>
      (e.level === "B2" || e.level === "C1") &&
      e.ex?.length > 0 &&
      /\[(.*?)\]/.test(e.ex[0]) &&
      e.ex[0].length <= 95 &&
      Boolean(e.defn) &&
      Boolean(e.pat) &&
      (e.col?.length ?? 0) >= 2 &&
      Boolean(e.ipa),
  );

  const pool = rich.length >= 2 ? rich : entries.filter((e) => e.ex?.length > 0 && /\[(.*?)\]/.test(e.ex[0]));
  if (pool.length === 0) return null;

  const shuffled = shuffleWithRng(pool, rng);
  const dragEntry = shuffled[0];
  const detailsEntry = shuffled[1] ?? shuffled[0];
  const dragSentence = dragEntry.ex[0];
  const dragAnswer = extractTargetWord(dragSentence, dragEntry.w);
  const distractors = buildDistractors(dragEntry, dragAnswer, entries, rng, 2);

  return {
    dragEntry,
    dragSentence,
    dragAnswer,
    dragChips: shuffleWithRng([dragAnswer, ...distractors], rng),
    detailsEntry,
  };
}

export function useVocabCorpus(): VocabCorpus {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["vocab-corpus"],
    queryFn: async () => {
      const results = await Promise.all(
        ALL_LEVELS.map(async (level) => {
          try {
            const res = await fetch(
              `${import.meta.env.BASE_URL}vocab/${level.toLowerCase()}.json`,
            );
            if (!res.ok) return [];
            const items: DictionaryEntry[] = await res.json();
            return items.map((entry) => ({ ...entry, level }));
          } catch {
            return [];
          }
        }),
      );
      return results.flat();
    },
    staleTime: Infinity,
  });

  return useMemo(() => {
    const entries = data ?? [];
    const levelCounts: Record<CEFRLevel, number> = {
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
      C1: 0,
    };

    for (const entry of entries) {
      if (entry.level in levelCounts) {
        levelCounts[entry.level] += 1;
      }
    }

    return {
      entries,
      totalWords: entries.length,
      levelCounts,
      isLoading,
      isError,
    };
  }, [data, isLoading, isError]);
}
