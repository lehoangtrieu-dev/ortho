import { useState, useEffect, useMemo } from "react";
import { loadCardProgress, STORAGE_KEY } from "../lib/srs";
import { loadSettings, getLocalSettings, type UserSettings } from "../lib/settings";
import { useAuth } from "../lib/auth";
import {
  TOPIC_CODES,
  type CardProgress,
  type CEFRLevel,
  type TopicCode,
} from "../types";

const ALL_LEVELS: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1"];

export function getLocalCardProgress(): CardProgress[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function hasSavedProgressSync(): boolean {
  return getLocalCardProgress().length > 0;
}

export function getCurrentWeekTopicInfo(): {
  topic: TopicCode;
  weekNumber: number;
} {
  const target = new Date();
  const start = new Date(target.getFullYear(), 0, 1);
  const diffInMs = target.getTime() - start.getTime();
  const diffInDays = Math.floor(diffInMs / (24 * 60 * 60 * 1000));
  const weekNumber = Math.ceil((diffInDays + start.getDay() + 1) / 7);
  const topic = TOPIC_CODES[weekNumber % TOPIC_CODES.length];
  return { topic, weekNumber };
}

export interface LevelProgressSummary {
  studied: number;
  mastered: number;
}

export interface HomeSummary {
  hasProgress: boolean;
  totalStudied: number;
  dueTodayCount: number;
  masteredCount: number;
  streakCount: number;
  lapsedCount: number;
  dailyGoal: number;
  activeLevels: CEFRLevel[];
  customWordsCount: number;
  levelStats: Record<CEFRLevel, LevelProgressSummary>;
  currentTopic: TopicCode;
  weekNumber: number;
  isSignedIn: boolean;
  displayName: string | null;
}

export function useHomeSummary(syncKey = 0): HomeSummary {
  const { user, loading: authLoading } = useAuth();
  const [progress, setProgress] = useState<CardProgress[]>(getLocalCardProgress);
  const [settings, setSettings] = useState<UserSettings>(getLocalSettings);

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    async function hydrate() {
      const [loadedProgress, loadedSettings] = await Promise.all([
        loadCardProgress(user?.uid),
        loadSettings(user?.uid),
      ]);
      if (active) {
        setProgress(loadedProgress);
        setSettings(loadedSettings);
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [user?.uid, authLoading, syncKey]);

  const { topic: currentTopic, weekNumber } = useMemo(
    () => getCurrentWeekTopicInfo(),
    [],
  );

  return useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const activeLevels = ALL_LEVELS.filter(
      (level) => settings.selectedLevels[level],
    );

    const levelStats: Record<CEFRLevel, LevelProgressSummary> = {
      A1: { studied: 0, mastered: 0 },
      A2: { studied: 0, mastered: 0 },
      B1: { studied: 0, mastered: 0 },
      B2: { studied: 0, mastered: 0 },
      C1: { studied: 0, mastered: 0 },
    };

    let dueTodayCount = 0;
    let masteredCount = 0;
    let streakCount = 0;
    let lapsedCount = 0;

    for (const card of progress) {
      if (card.level in levelStats) {
        levelStats[card.level].studied += 1;
        if (card.interval > 30) {
          levelStats[card.level].mastered += 1;
        }
      }

      if (card.interval > 30) {
        masteredCount += 1;
      } else if (card.reps === 0) {
        lapsedCount += 1;
      } else {
        streakCount += 1;
      }

      if (card.dueDate <= todayStr && activeLevels.includes(card.level)) {
        dueTodayCount += 1;
      }
    }

    return {
      hasProgress: progress.length > 0,
      totalStudied: progress.length,
      dueTodayCount,
      masteredCount,
      streakCount,
      lapsedCount,
      dailyGoal: settings.newWordsPerDay,
      activeLevels,
      customWordsCount: settings.customWords.length,
      levelStats,
      currentTopic,
      weekNumber,
      isSignedIn: Boolean(user),
      displayName: user?.displayName ?? null,
    };
  }, [progress, settings, currentTopic, weekNumber, user]);
}
